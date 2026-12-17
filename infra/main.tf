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
# This is also required for the S3 bucket policy not to be blocked.
resource "aws_s3_bucket_public_access_block" "allow_public" {
  bucket = aws_s3_bucket.media_bucket.id

  block_public_acls       = false
  block_public_policy     = false
  ignore_public_acls      = false
  restrict_public_buckets = false
}

module "dynamodb_projects" {
  source = "./modules/dynamo-projects"
}

# TODO: infra/modules/signing-lambda still defines create_project, get_file,
# get_project_list, and put_file. This root no longer instantiates that module,
# and the Hono function in apps/api serves those operations. Leave the module
# in place. Deleting the deployed Lambdas, role, and HTTP API needs a separate
# approved apply.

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
  name = "/multistage-photo-admin/project-dynamodb-arn"
  type = "String"
  value = module.dynamodb_projects.dynamodb_arn
}
