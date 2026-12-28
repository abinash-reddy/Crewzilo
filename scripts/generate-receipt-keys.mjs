#!/usr/bin/env node
/**
 * C402-6: Generate an Ed25519 signing key pair for AgentForge usage receipts.
 * Prints PEM values to stdout — paste RECEIPT_SIGNING_KEY into backend/.env (never commit!).
 */
import crypto from 'node:crypto'

const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519')
const privPem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString().trim()
const pubJwk = publicKey.export({ format: 'jwk' })

console.log('# Paste into backend/.env (single-line escaped newlines):')
console.log(`RECEIPT_SIGNING_KEY="${privPem.replace(/\n/g, '\\n')}"`)
console.log('\n# Public JWK (served automatically at /.well-known/agentforge-receipts.json):')
console.log(JSON.stringify({ ...pubJwk, alg: 'EdDSA', use: 'sig' }, null, 2))
