#!/usr/bin/env bash
# Chạy MỘT LẦN cho mỗi môi trường, trong Google Cloud Shell bằng tài khoản Owner:
#   bash setup-wif.sh <firebase-project-id> <staging|production>
# Tạo Workload Identity cho GitHub Actions (không có khóa JSON). Cuối cùng in ra biến cần đặt trong GitHub.
# Hoàn tác: gcloud iam service-accounts delete github-hosting-<env>@<project>.iam.gserviceaccount.com
set -euo pipefail
PROJECT=${1:?thiếu project id}
ENVIRONMENT=${2:?thiếu staging|production}
REPO=${REPO:-quochuynh67/quoc-tattantat67k1}
POOL=github
PROVIDER=github-actions
SA="github-hosting-$ENVIRONMENT"
EMAIL="$SA@$PROJECT.iam.gserviceaccount.com"
NUMBER=$(gcloud projects describe "$PROJECT" --format='value(projectNumber)')

gcloud services enable iamcredentials.googleapis.com sts.googleapis.com firebasehosting.googleapis.com --project "$PROJECT"
gcloud iam workload-identity-pools describe $POOL --project "$PROJECT" --location global >/dev/null 2>&1 ||
  gcloud iam workload-identity-pools create $POOL --project "$PROJECT" --location global
gcloud iam workload-identity-pools providers describe $PROVIDER --project "$PROJECT" --location global --workload-identity-pool $POOL >/dev/null 2>&1 ||
  gcloud iam workload-identity-pools providers create-oidc $PROVIDER --project "$PROJECT" --location global --workload-identity-pool $POOL \
    --issuer-uri https://token.actions.githubusercontent.com \
    --attribute-mapping 'google.subject=assertion.sub,attribute.repo_env=assertion.repository+":"+assertion.environment' \
    --attribute-condition "assertion.repository=='$REPO'"
gcloud iam service-accounts describe "$EMAIL" --project "$PROJECT" >/dev/null 2>&1 ||
  gcloud iam service-accounts create "$SA" --project "$PROJECT" --display-name "GitHub Hosting deploy ($ENVIRONMENT)"
for role in roles/firebasehosting.admin roles/serviceusage.apiKeysViewer; do
  gcloud projects add-iam-policy-binding "$PROJECT" --member "serviceAccount:$EMAIL" --role "$role" --condition=None >/dev/null
done
# Chỉ job chạy trong GitHub environment này của đúng repo mới dùng được service account
gcloud iam service-accounts add-iam-policy-binding "$EMAIL" --project "$PROJECT" --role roles/iam.workloadIdentityUser \
  --member "principalSet://iam.googleapis.com/projects/$NUMBER/locations/global/workloadIdentityPools/$POOL/attribute.repo_env/$REPO:$ENVIRONMENT" >/dev/null

cat <<OUT

Đặt trong GitHub environment "$ENVIRONMENT":
  gh variable set GCP_WIF_PROVIDER --env $ENVIRONMENT -R $REPO --body "projects/$NUMBER/locations/global/workloadIdentityPools/$POOL/providers/$PROVIDER"
  gh variable set GCP_SERVICE_ACCOUNT --env $ENVIRONMENT -R $REPO --body "$EMAIL"
OUT
