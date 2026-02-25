const AWS = require('aws-sdk');
const { v4: uuidv4 } = require('uuid');

const dynamodb = new AWS.DynamoDB.DocumentClient();
const s3 = new AWS.S3();
const BUCKET_NAME = process.env.BUCKET_NAME;

// Universal CORS headers that will be included in EVERY response
const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token,userId',
    'Access-Control-Allow-Credentials': true,
    'Content-Type': 'application/json'
};

exports.handler = async (event) => {
    console.log('Event:', JSON.stringify(event, null, 2));
    
    // Handle OPTIONS preflight immediately
    if (event.httpMethod === 'OPTIONS') {
        console.log('Handling OPTIONS preflight request');
        return {
            statusCode: 200,
            headers: headers,
            body: ''
        };
    }
    
    try {
        const userId = event.headers?.userid || event.headers?.userId || event.headers?.USERID || 'anonymous';
        console.log('User ID:', userId);
        
        // GET /documents
        if (event.httpMethod === 'GET' && event.path === '/documents') {
            console.log('Getting documents for user:', userId);
            
            const params = {
                TableName: 'DocumentProcessor',
                FilterExpression: 'userId = :userId',
                ExpressionAttributeValues: {
                    ':userId': userId
                }
            };
            
            const result = await dynamodb.scan(params).promise();
            console.log(`Found ${result.Items?.length || 0} documents`);
            
            return {
                statusCode: 200,
                headers: headers,
                body: JSON.stringify(result.Items || [])
            };
        }
        
        // POST /documents
        if (event.httpMethod === 'POST' && event.path === '/documents') {
            console.log('Processing upload request');
            
            // Parse the body (handle both string and object)
            const body = typeof event.body === 'string' ? JSON.parse(event.body) : event.body;
            console.log('Request body:', body);
            
            const { fileName, fileType } = body;
            
            if (!fileName || !fileType) {
                return {
                    statusCode: 400,
                    headers: headers,
                    body: JSON.stringify({ error: 'fileName and fileType are required' })
                };
            }
            
            const documentId = uuidv4();
            const key = `${userId}/${documentId}-${fileName}`;
            
            // Generate pre-signed URL for upload
            const uploadUrl = s3.getSignedUrl('putObject', {
                Bucket: BUCKET_NAME,
                Key: key,
                ContentType: fileType,
                Expires: 300
            });
            
            console.log('Generated upload URL for:', key);
            
            // Save to DynamoDB
            const timestamp = new Date().toISOString();
            await dynamodb.put({
                TableName: 'DocumentProcessor',
                Item: {
                    documentId: documentId,
                    userId: userId,
                    fileName: fileName,
                    fileKey: key,
                    status: 'PENDING',
                    createdAt: timestamp,
                    updatedAt: timestamp
                }
            }).promise();
            
            console.log('Saved to DynamoDB:', documentId);
            
            return {
                statusCode: 200,
                headers: headers,
                body: JSON.stringify({
                    documentId: documentId,
                    uploadUrl: uploadUrl,
                    key: key,
                    fileName: fileName
                })
            };
        }
        
        // GET /documents/{id}
        if (event.httpMethod === 'GET' && event.path.startsWith('/documents/')) {
            const documentId = event.path.split('/')[2];
            console.log('Getting document:', documentId, 'for user:', userId);
            
            const result = await dynamodb.get({
                TableName: 'DocumentProcessor',
                Key: {
                    documentId: documentId,
                    userId: userId
                }
            }).promise();
            
            if (!result.Item) {
                return {
                    statusCode: 404,
                    headers: headers,
                    body: JSON.stringify({ error: 'Document not found' })
                };
            }
            
            return {
                statusCode: 200,
                headers: headers,
                body: JSON.stringify(result.Item)
            };
        }
        
        // If we get here, no route matched
        console.log('No route matched:', event.httpMethod, event.path);
        return {
            statusCode: 404,
            headers: headers,
            body: JSON.stringify({ error: 'Not found' })
        };
        
    } catch (error) {
        console.error('ERROR:', error);
        console.error('ERROR STACK:', error.stack);
        
        return {
            statusCode: 500,
            headers: headers,
            body: JSON.stringify({ 
                error: error.message,
                stack: error.stack 
            })
        };
    }
};
