# Escrow Architecture Decision: Masumi vs Custom Aiken Validator

## Context
AgentForge requires escrowed payments for long-running or high-value Cardano agent runs before developer settlement.

## Evaluation
| Option | Pros | Cons |
|---|---|---|
| **Masumi Payment Contracts** | Standardized agentic registry & payment flows on Cardano; community maintained | Extra external contract lifecycle & registry assumptions beyond AgentForge's existing ledger |
| **Custom Aiken Validator (`/contracts/validators/escrow.ak`)** | Minimal datum (`payer`, `payee`, `amount`, `deadline`, `job_hash`), exact `Release` / `Refund` redeemers matching our double-entry ledger, easy to property-test with `aiken check` | Requires an independent security audit before mainnet deployment |

## Decision
For **preprod**, AgentForge includes a minimal Aiken validator scaffold in `/contracts/validators/escrow.ak` with:
- Datum: `{ payer, payee, amount, deadline, job_hash }`
- Redeemers: `Release` (requires platform signature) and `Refund` (requires payer signature after `deadline`).
- **Mainnet deployment requires an independent third-party smart-contract audit.**
