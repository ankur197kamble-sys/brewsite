import { eraseLoyaltyCustomer } from "@/app/db/orders";
import { getCafeSession } from "@/app/lib/session";
import { normalizeIndianMobile } from "@/app/lib/orders";
import { asRecord } from "@/app/lib/json";
import { apiError, apiSuccess, readJsonBody } from "@/app/lib/api-response";
import { logError } from "@/app/lib/log";

/**
 * Staff delete a customer's loyalty data for `{ phone }` when the customer
 * withdraws consent, as the privacy notice promises. Only the signed-in
 * staff member's own café is touched.
 */
export async function POST(request: Request) {
  try {
    const session = await getCafeSession();
    if (!session) return apiError("Authentication required", 401);

    const phone = normalizeIndianMobile(asRecord(await readJsonBody(request))?.phone);
    if (!phone) return apiError("Enter a valid 10-digit mobile number", 400);

    return apiSuccess(await eraseLoyaltyCustomer(session.cafeId, phone));
  } catch (error) {
    logError("Failed to delete loyalty data:", error);
    return apiError("Failed to delete loyalty data", 500);
  }
}
