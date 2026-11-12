# Runtime mode and port; WEB_ORIGIN lists browser origins allowed by the API.
NODE_ENV=development
PORT=3000
WEB_ORIGIN=http://localhost:5173
# Database connection and development-only unauthenticated school API toggle.
DATABASE_URL=postgresql://neondb_owner:npg_Y3wMzTrOiJ6S@ep-morning-dawn-b96ocmzv-pooler.c-7.eu-central-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require
ALLOW_UNAUTHENTICATED_SCHOOL_API=true
# Neon Object Storage endpoint, credentials, region, and bucket.
AWS_ENDPOINT_URL_S3=https://br-summer-feather-b9x99lx9.storage.c-7.eu-central-1.aws.neon.tech
AWS_ACCESS_KEY_ID=nak_live_def18e2a64894449969ceef088c69d54
AWS_SECRET_ACCESS_KEY=nsk_live_2bd3401a5e54534c54d93b79ed688f80ec267029f7e6d211fdf775e78a76194c
AWS_REGION=eu-central-1
NEON_OBJECT_STORAGE_BUCKET=assets


# Authentication code lifetime, rate limits, proxy trust, and local upload directory.
LOGIN_OTP_MINUTES=3
AUTH_OTP_PEPPER=replace-with-a-stable-random-secret-at-least-32-characters
TRUST_PROXY=1
# false disables proxy trust; set a trusted hop count (for example 1) or proxy address/CIDR list only when deployed behind a proxy.
LOCAL_UPLOAD_DIR=./uploads
LOGIN_MAX_ATTEMPTS=5
LOGIN_LOCKOUT_MINUTES=15
LOGIN_RATE_LIMIT_WINDOW_MINUTES=15
LOGIN_RATE_LIMIT_PER_IP=10
LOGIN_RATE_LIMIT_PER_IDENTIFIER=5
OTP_MAX_ATTEMPTS=10
OTP_RATE_LIMIT_PER_USER=10
OTP_RESEND_LIMIT=3
OTP_RESEND_WINDOW_MINUTES=10
# Pino log verbosity (for example: debug, info, warn, or error).
LOG_LEVEL=info


# -----------------------------------------------------------------------------
# M-Pesa Configuration
# -----------------------------------------------------------------------------
MPESA_ENVIRONMENT="sandbox"
MPESA_ALLOWED_IPS="your_allowed_ips_here"

# Sandbox Credentials (StkPush)
MPESA_CONSUMER_KEY="2Wbdl9OD0hZ5tkWJydsgQMqSyY4sOhNxQAJTcnDl8VakDvAU"
MPESA_CONSUMER_SECRET="HWkrkhMCKWujptSCCumQRX7zBVC1RFrV8waJkZgAwg1JwGcjlzh39cpFIIUD7Ktc"
MPESA_SHORTCODE="174379"
MPESA_PASSKEY="bfb279f9aa9bdbcf158e97dd71a467cd2e0c893059b10f78e6b72ada1ed2c919"
MPESA_CALLBACK_URL="https://3f73-197-138-13-254.ngrok-free.app/api/v1/fees/mpesa/callback"

# Reversal Credentials
MPESA_REVERSAL_RESULT_URL=https://3f73-197-138-13-254.ngrok-free.app/api/mpesa/reversal/result
MPESA_REVERSAL_TIMEOUT_URL=https://3f73-197-138-13-254.ngrok-free.app/api/mpesa/reversal/queue
MPESA_REVERSAL_CALLBACK_URL=https://3f73-197-138-13-254.ngrok-free.app/api/mpesa/reversal/callback

# ⚠ DO NOT HARD CODE PASSWORD IN PRODUCTION
# Use vault / secret manager later
MPESA_INITIATOR_PASSWORD=Safaricom123!!

# B2C Credentials
MPESA_INITIATOR_NAME=testapi
MPESA_B2C_RESULT_URL=https://3f73-197-138-13-254.ngrok-free.app/api/mpesa/b2c/callback
MPESA_B2C_TIMEOUT_URL=https://3f73-197-138-13-254.ngrok-free.app/api/mpesa/b2c/timeout

# Transaction Status Credentials
MPESA_TRANSACTIONSTATUS_RESULT_URL=https://3f73-197-138-13-254.ngrok-free.app/api/mpesa/transaction/status/callback
MPESA_TRANSACTIONSTATUS_TIMEOUT_URL=https://3f73-197-138-13-254.ngrok-free.app/api/mpesa/transaction/status/timeout

# mpesa Ratiba
MPESA_RATIBA_CALLBACK_URL=https://3f73-197-138-13-254.ngrok-free.app/api/mpesa/ratiba/callback

# Account Balance
MPESA_QUEUE_TIMEOUT_URL=https://3f73-197-138-13-254.ngrok-free.app/api/mpesa/account/balance/timeout
MPESA_RESULT_URL=https://3f73-197-138-13-254.ngrok-free.app/api/mpesa/account/balance/result

# MPESA_CERT_PATH=./cert/production.cer
# Put certificates inside:
# server/certs/
MPESA_CERT_PATH=certs/sandbox.cer 


# Ngrok 
USE_NGROK=true
NGROK_AUTHTOKEN=2lNcFqmXYHLtgmDoqZJLWhUWala_56vmpsZKN8QTAoGddVaJm


# SMTP email delivery for email verification and password recovery.
SMTP_HOST="smtp.gmail.com"
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER="murichuchichi@gmail.com"
SMTP_PASSWORD="lrek jmbz cdrk otnh"
AUTH_EMAIL_FROM="School SMIS <murichuchichi@gmail.com>"
