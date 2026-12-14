# Deploy Fieldwork to AWS Academy Learner Lab

Run the AWS CLI commands from the repository root. The [CloudFormation template](../infrastructure/CloudFormation.yaml) creates a VPC, a public subnet, and one Amazon Linux 2023 EC2 instance. The instance builds the selected Fieldwork commit and runs Nginx, the Node.js API, and PostgreSQL with Docker Compose. It uses the existing `LabInstanceProfile` by default.

## 1. Activate the lab and check the CLI

Start AWS Academy Learner Lab. Open **AWS Details → AWS CLI** and add the temporary access key, secret key, and session token to your local AWS credentials file. Set `aws_profile` to the name of that profile and `aws_region` to the Region shown in your lab console.

```sh
aws_profile=fieldwork
aws_region=us-east-1
stack_name=fieldwork-coursework
aws sts get-caller-identity --profile "$aws_profile" --region "$aws_region"
```

Continue when the CLI returns your lab identity. Refresh the credentials from AWS Details after a lab session expires.

## 2. Choose a GitHub commit and validate the template

Set `http_cidr` to the public IPv4 address of the network you will use to view the site, followed by `/32`. Use an approved CIDR covering the demonstration network if it differs from your own. Replace the example address below.

```sh
http_cidr=203.0.113.10/32
git fetch origin main
fieldwork_commit=$(git rev-parse origin/main)
aws cloudformation validate-template \
  --template-body file://infrastructure/CloudFormation.yaml \
  --profile "$aws_profile" --region "$aws_region"
```

Check that validation returns the template description and parameters. The instance downloads the selected public GitHub commit during provisioning.

## 3. Create the stack

Check the remaining lab budget and permitted EC2 instance types. The template defaults to `t3.small` and a 24 GiB encrypted root volume.

```sh
aws cloudformation create-stack \
  --stack-name "$stack_name" \
  --template-body file://infrastructure/CloudFormation.yaml \
  --parameters \
    "ParameterKey=RepositoryCommit,ParameterValue=$fieldwork_commit" \
    "ParameterKey=AllowedHttpCidr,ParameterValue=$http_cidr" \
  --profile "$aws_profile" --region "$aws_region"

aws cloudformation wait stack-create-complete \
  --stack-name "$stack_name" \
  --profile "$aws_profile" --region "$aws_region"
```

Open the stack’s **Events** tab to follow provisioning. The instance signals success after the homepage and request API respond on port 80. CloudFormation then shows `CREATE_COMPLETE`.

## 4. Verify the website

```sh
website_url=$(aws cloudformation describe-stacks \
  --stack-name "$stack_name" \
  --query 'Stacks[0].Outputs[?OutputKey==`WebsiteUrl`].OutputValue | [0]' \
  --output text --profile "$aws_profile" --region "$aws_region")

printf 'Fieldwork: %s\n' "$website_url"
curl --fail --silent --show-error "${website_url}api/requests"
```

Open the printed HTTP URL in your browser. Check the homepage and request queue, then create a fictional request and refresh the page to verify it persists. The EC2 stack initializes its own PostgreSQL volume with the project’s fixture data.

If provisioning fails, check **CloudFormation → Stacks → Events** for the resource error. If the lab profile supports Session Manager, connect from the EC2 console and inspect the startup logs.

```sh
sudo tail -n 100 /var/log/cloud-init-output.log
sudo journalctl -u fieldwork --no-pager -n 100
```

## Instance lifecycle

The Fieldwork systemd service starts the built Compose stack after a reboot. If you stop and start the instance, check its current **Public IPv4 address** in the EC2 console and open that address over HTTP.

The commit parameter selects the source for initial provisioning. A later change to that parameter does not rerun the bootstrap on a running instance. The PostgreSQL volume resides on the EC2 root disk. Export any coursework data you need to keep before deleting the stack or replacing the instance.

## Coursework deployment verification

On 14 December 2026, stack `fieldwork-coursework` reached `CREATE_COMPLETE` in AWS Academy `us-east-1`. It launched one `t3.small` instance from GitHub revision `2bffa812a2de8b6d4a8dabf3569e4ac20597813e` and received the instance’s success signal after bootstrap.

- The EC2 instance was running with IMDSv2 required. The security group allowed inbound HTTP on port 80 from a single client IPv4 address.
- The homepage and the requests, buildings, and equipment endpoints returned HTTP 200. Safari rendered the live request queue.
- The live API created fictional request #4 and returned the saved record on a separate read.
