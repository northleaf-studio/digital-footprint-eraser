# Serves the static site with nginx.
# The earlier Dockerfile copied scripts and config files that do not exist
# in this repository, so it could not build.
FROM nginx:1.27-alpine

COPY index.html auth.html dark-web-monitoring.html deepfake-detection.html \
     social-media-auditor.html email-confirmation.html email-verified.html \
     email-verification-handler.js database-integration.js manifest.json \
     /usr/share/nginx/html/
COPY assets /usr/share/nginx/html/assets

EXPOSE 80
