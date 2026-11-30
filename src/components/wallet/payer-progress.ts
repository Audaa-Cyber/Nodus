export type PaymentStage = "idle" | "authorizing" | "broadcasting" | "verifying" | "settled" | "error";

/** Presentation only: a broadcast cannot substitute for backend settlement. */
export function paymentProgress({ stage, depositTxHash, approvalTxHash, direct }: {
  stage: PaymentStage;
  depositTxHash: string | null;
  approvalTxHash: string | null;
  direct: boolean;
}) {
  return {
    current: stage === "settled" ? 3 : depositTxHash ? 2 : direct || approvalTxHash ? 1 : 0,
    complete: stage === "settled",
    allowanceRequired: !direct,
  };
}

export function paymentVerificationMessage({ providerProgress, waitingForFinality }: {
  providerProgress?: { message?: unknown };
  waitingForFinality?: boolean;
}) {
  const message = providerProgress?.message;
  if (typeof message === "string" && message.trim()) return message;
  return waitingForFinality
    ? "Waiting for destination block confirmations."
    : "NODUS saved the transaction and is independently verifying destination settlement. Do not submit another payment.";
}
