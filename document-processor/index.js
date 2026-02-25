const AWS = require('aws-sdk');
const { v4: uuidv4 } = require('uuid');

const s3 = new AWS.S3();
const textract = new AWS.Textract();
const comprehend = new AWS.Comprehend();
const dynamodb = new AWS.DynamoDB.DocumentClient();

exports.handler = async (event) => {
    try {
        console.log('Event received:', JSON.stringify(event));
        
        // Get bucket and key from S3 event
        const bucket = event.Records[0].s3.bucket.name;
        const key = decodeURIComponent(event.Records[0].s3.object.key.replace(/\+/g, ' '));
        
        // Generate document ID
        const documentId = uuidv4();
        const userId = key.split('/')[0];
        
        // Update status to PROCESSING
        await updateDocumentStatus(documentId, userId, 'PROCESSING');
        
        // Extract text using Textract
        const textractResult = await extractTextFromDocument(bucket, key);
        
        // Analyze text with Comprehend
        const comprehendResult = await analyzeTextWithComprehend(textractResult.text);
        
        // Store results in DynamoDB
        await storeResults(documentId, userId, {
            textract: textractResult,
            comprehend: comprehendResult,
            status: 'COMPLETED',
            timestamp: new Date().toISOString()
        });
        
        return {
            statusCode: 200,
            body: JSON.stringify({
                documentId,
                message: 'Document processed successfully'
            })
        };
    } catch (error) {
        console.error('Error processing document:', error);
        
        if (documentId && userId) {
            await updateDocumentStatus(documentId, userId, 'FAILED', error.message);
        }
        
        throw error;
    }
};

async function extractTextFromDocument(bucket, key) {
    const params = {
        Document: {
            S3Object: {
                Bucket: bucket,
                Name: key
            }
        }
    };
    
    const result = await textract.detectDocumentText(params).promise();
    
    const text = result.Blocks
        .filter(block => block.BlockType === 'LINE')
        .map(block => block.Text)
        .join('\n');
    
    return {
        text,
        blocks: result.Blocks,
        pages: result.Blocks.filter(b => b.BlockType === 'PAGE').length
    };
}

async function analyzeTextWithComprehend(text) {
    const truncatedText = text.slice(0, 5000);
    
    const [entities, keyPhrases, sentiment] = await Promise.all([
        comprehend.detectEntities({
            Text: truncatedText,
            LanguageCode: 'en'
        }).promise(),
        comprehend.detectKeyPhrases({
            Text: truncatedText,
            LanguageCode: 'en'
        }).promise(),
        comprehend.detectSentiment({
            Text: truncatedText,
            LanguageCode: 'en'
        }).promise()
    ]);
    
    return {
        entities: entities.Entities,
        keyPhrases: keyPhrases.KeyPhrases,
        sentiment: sentiment.Sentiment,
        sentimentScore: sentiment.SentimentScore
    };
}

async function storeResults(documentId, userId, data) {
    const params = {
        TableName: 'DocumentProcessor',
        Item: {
            documentId,
            userId,
            ...data
        }
    };
    
    await dynamodb.put(params).promise();
}

async function updateDocumentStatus(documentId, userId, status, errorMessage = null) {
    const params = {
        TableName: 'DocumentProcessor',
        Key: {
            documentId,
            userId
        },
        UpdateExpression: 'SET #status = :status, updatedAt = :timestamp',
        ExpressionAttributeNames: {
            '#status': 'status'
        },
        ExpressionAttributeValues: {
            ':status': status,
            ':timestamp': new Date().toISOString()
        }
    };
    
    if (errorMessage) {
        params.UpdateExpression += ', errorMessage = :errorMessage';
        params.ExpressionAttributeValues[':errorMessage'] = errorMessage;
    }
    
    await dynamodb.update(params).promise();
}
