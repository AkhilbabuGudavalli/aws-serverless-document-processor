
**AWS Serverless Document Processor :**

Hi! I'm Akhil Babu Gudavalli, a recent graduate passionate about cloud computing and full-stack development. This is my hands-on project where I built a complete document processing system using AWS serverless technologies.

**What This Project Does**

Ever wished you could just upload a document and have a computer read and understand it automatically? That's exactly what this does.
Upload any PDF or image → Get back extracted text + AI analysis
Simple on the surface, but there's a lot going on underneath.

I built the interface using React because I wanted it to feel fast and modern. No clunky page reloads - just smooth interactions. The drag-and-drop upload area? That was tricky but now works perfectly. You can see your documents, check processing status, and view AI insights all in one place.
Instead of renting servers, I went serverless with AWS. Here's what each part does:
API Gateway - Acts like a receptionist, directing requests to the right place
Lambda Functions - My code runs here, but only when needed (cost-effective!)
S3 Storage - Holds both the website files and uploaded documents
DynamoDB - A database that keeps track of every document and its status
Amazon Textract reads text from documents - even from scanned images.

 **How Data Flows**
 
When you upload a document:
React app asks API Gateway for an upload URL
You upload directly to S3 (secure and fast)
S3 triggers a Lambda function automatically
Lambda calls Textract → then saves to DynamoDB
Your dashboard shows real-time updates

**Challenges I Faced**

Honestly, this project took longer than expected. The biggest headache? CORS errors. My React app couldn't talk to my API for two days! But debugging that taught me more about cloud security than any tutorial could.
Another challenge was handling async processing - documents don't process instantly. I had to figure out how to show "Processing" states and update the UI when jobs complete.

 **What This Taught Me**

How to design cloud architectures that actually scale
That security (IAM roles, environment variables) isn't optional
Debugging distributed systems is different from debugging local code
Building something useful takes patience and persistence

**Try**

Frontend: http://doc-processor-frontend-20260225170044.s3-website-us-east-1.amazonaws.com

API: https://h1bniuza26.execute-api.us-east-1.amazonaws.com/prod

Or check the code: https://github.com/AkhilbabuGudavalli/aws-serverless-document-processor


**Let's Talk**

LinkedIn: https://www.linkedin.com/in/gudavalliakhilbabu/
