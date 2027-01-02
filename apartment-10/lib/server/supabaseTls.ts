import { readFileSync } from "node:fs";

const PEM_CERTIFICATE_PATTERN = /-----BEGIN CERTIFICATE-----[\s\S]+-----END CERTIFICATE-----/;

function validatePemCertificate(value: string) {
  if (!PEM_CERTIFICATE_PATTERN.test(value)) {
    throw new Error("Supabase CA certificate is not a valid PEM certificate");
  }
  return value;
}

export function getSupabaseCaCertificate() {
  const encoded = process.env.SUPABASE_CA_CERT_B64?.trim();
  if (encoded) {
    const normalized = encoded.replace(/\s+/g, "");
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(normalized) || normalized.length % 4 !== 0) {
      throw new Error("SUPABASE_CA_CERT_B64 is not valid Base64");
    }
    return validatePemCertificate(Buffer.from(normalized, "base64").toString("utf8"));
  }

  const certificatePath = process.env.SUPABASE_CA_CERT_PATH?.trim();
  if (certificatePath) return validatePemCertificate(readFileSync(certificatePath, "utf8"));
  return undefined;
}
