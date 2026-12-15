import { hasTreatProof, redeemReward } from "@/app/db/orders";
import { normalizeTreatCode } from "@/app/lib/treat-code";
import { getCafeSession } from "@/app/lib/session";
import { normalizeIndianMobile } from "@/app/lib/orders";
import { asRecord } from "@/app/lib/json";
import { apiError, apiSuccess, readJsonBody } from "@/app/lib/api-response";
import { logError } from "@/app/lib/log";

/**
 * Staff redeem one reward for `{ phone, code }`. The code is shown on the
 * customer's own phone (their collected order's stamp card), so a number
 * said out loud is not enough to take someone else's treat.
 */
export async function POST(request: Request) {
  try {
    const session = await getCafeSession();
    if (!session) return apiError("Authentication required", 401);

    const body = asRecord(await readJsonBody(request));
    const phone = normalizeIndianMobile(body?.phone);
    if (!phone) return apiError("Enter a valid 10-digit mobile number", 400);
    const code = normalizeTreatCode(body?.code);
    if (!code) return apiError("Enter the 6-digit treat code from the customer's phone", 400);
    if (!(await hasTreatProof(session.cafeId, phone, code))) {
      return apiError(
        "That treat code does not match this number. Ask the customer to open their stamp card on their own phone.",
        403,
      );
    }

    const card = await redeemReward(session.cafeId, phone);
    if (!card) return apiError("No reward available for this number yet", 409);
    return apiSuccess(card);
  } catch (error) {
    logError("Failed to redeem reward:", error);
    return apiError("Failed to redeem reward", 500);
  }
}
