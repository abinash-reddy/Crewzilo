use aiken/crypto.{VerificationKeyHash}
use cardano/transaction.{OutputReference, Transaction}

pub type EscrowDatum {
  payer: VerificationKeyHash,
  payee: VerificationKeyHash,
  amount: Int,
  deadline: Int,
  job_hash: ByteArray,
}

pub type EscrowRedeemer {
  Release
  Refund
}

validator agentforge_escrow(platform_pkh: VerificationKeyHash) {
  spend(
    datum_opt: Option<EscrowDatum>,
    redeemer: EscrowRedeemer,
    _own_ref: OutputReference,
    tx: Transaction,
  ) {
    expect Some(datum) = datum_opt
    when redeemer is {
      Release -> list.has(tx.extra_signatories, platform_pkh)
      Refund -> list.has(tx.extra_signatories, datum.payer)
    }
  }
}
