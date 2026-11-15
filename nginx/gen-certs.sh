#!/bin/sh
# Generate a self-signed cert covering all public hostnames, if none exists.
# Also write ca-bundle.crt: the system CAs plus our cert. SSL_CERT_FILE and REQUESTS_CA_BUNDLE point
# here, so services can verify both public HTTPS sites and the internal self-signed cert.
set -eu
if [ -s /certs/tls.crt ] && [ -s /certs/tls.key ]; then
  echo "certs exist, skipping"
else
  openssl req -x509 -newkey rsa:2048 -nodes -days "${CERT_DAYS:-365}" \
    -keyout /certs/tls.key -out /certs/tls.crt \
    -subj "/CN=${APP_HOST}" \
    -addext "subjectAltName=DNS:${AUTH_HOST},DNS:${CHAT_HOST},DNS:${APP_HOST},DNS:${BOOKSTACK_HOST},DNS:${DOCLING_HOST}" \
    -addext "basicConstraints=critical,CA:TRUE"
  chmod 644 /certs/tls.crt /certs/tls.key
  echo "generated self-signed cert for ${AUTH_HOST} ${CHAT_HOST} ${APP_HOST}"
fi

# Rebuilt on every run so it always includes the current tls.crt.
cat /etc/ssl/certs/ca-certificates.crt /certs/tls.crt > /certs/ca-bundle.crt.tmp
mv /certs/ca-bundle.crt.tmp /certs/ca-bundle.crt
chmod 644 /certs/ca-bundle.crt
echo "wrote /certs/ca-bundle.crt"
