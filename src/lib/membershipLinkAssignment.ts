import { getEnv } from "../utils/getEnv";
import {
  MEMBERSHIP_LINK_EXPERIMENT,
  type MembershipLinkVariant,
  variantFromFeature,
} from "../utils/membershipLinkExperiment";
import { evalServerFeature, loadFeaturePayload } from "./growthbookServer";
import { requestAssignmentId } from "./visitorAssignment";

/** The variant GrowthBook assigns this visitor, or null when not in the test (flag off, CDN down,
 * or no stable id). `now` is for tests. */
export async function assignMembershipLink(
  request: Request,
  locals: unknown,
  now?: () => Date
): Promise<MembershipLinkVariant | null> {
  try {
    const clientKey = getEnv("PUBLIC_GROWTHBOOK_CLIENT_KEY", locals);
    const payload = clientKey ? await loadFeaturePayload(clientKey) : undefined;
    if (!payload) return null;
    const id = await requestAssignmentId(request, locals, now);
    if (!id) return null;
    return variantFromFeature(evalServerFeature(payload, MEMBERSHIP_LINK_EXPERIMENT, id));
  } catch (error) {
    console.error("Membership projects link assignment failed", error);
    return null;
  }
}
