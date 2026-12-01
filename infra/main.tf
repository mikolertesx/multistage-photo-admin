terraform {
  backend "s3" {
    bucket       = "terraform-locks-1447"
    key          = "global/multistage-photo-admin"
    region       = "us-east-1"
    use_lockfile = true
  }
}

provider "aws" {
  region = "us-east-1"
}

resource "aws_s3_bucket" "media_bucket" {
  bucket = "multistage-photo-admin-media-bucket"
}

# This bucket won't be used through CloudFront.
# IThis is also required for the S3 bucket policy not to be blocked.
resource "aws_s3_bucket_public_access_block" "allow_public" {
  bucket = aws_s3_bucket.media_bucket.id

  block_public_acls       = false
  block_public_policy     = false
  ignore_public_acls      = false
  restrict_public_buckets = false
}

resource "aws_s3_bucket_policy" "allow_external_access" {
  bucket = aws_s3_bucket.media_bucket.id
  policy = data.aws_iam_policy_document.allow_access_from_another_account.json

  depends_on = [aws_s3_bucket_public_access_block.allow_public]
}

data "aws_iam_policy_document" "allow_access_from_another_account" {
  statement {
    principals {
      type        = "AWS"
      identifiers = ["*"]
    }

    actions = [
      "s3:GetObject",
      "s3:ListBucket",
    ]

    resources = [
      aws_s3_bucket.media_bucket.arn,
      "${aws_s3_bucket.media_bucket.arn}/*",
    ]
  }
}

module "dynamodb_projects" {
  source = "./modules/dynamo-projects"
}

module "signing_lambda" {
  source              = "./modules/signing-lambda"
  bucket_id           = aws_s3_bucket.media_bucket.id
  dynamodb_table_name = module.dynamodb_projects.dynamodb_name
  dynamodb_table_arn  = module.dynamodb_projects.dynamodb_arn
}

resource "aws_ssm_parameter" "media_bucket" {
  name  = "/multistage-photo-admin/media-bucket"
  type  = "String"
  value = aws_s3_bucket.media_bucket.id
}

resource "aws_ssm_parameter" "dynamodb_name" {
  name = "/multistage-photo-admin/project-dynamodb-name"
  type = "String"
  value = module.dynamodb_projects.dynamodb_name
}

resource "aws_ssm_parameter" "dynamodb_arn" {
  name = "/multistage-photo-admin/project-dynamodb-name"
  type = "String"
  value = module.dynamodb_projects.dynamodb_arn
}

output "apigateway_url" {
  value = module.signing_lambda.apigateway_url
}

output "openapi" {
  value = module.signing_lambda.openapi
  sensitive = true
}
