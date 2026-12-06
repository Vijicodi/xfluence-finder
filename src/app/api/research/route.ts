import {
  CampaignBriefError,
  executeDemoResearch,
  executeResearch,
} from "@/lib/research/service";

export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "Request body must be valid JSON." },
      { status: 400 },
    );
  }

  try {
    if (new URL(request.url).searchParams.get("mode") === "demo") {
      return Response.json(executeDemoResearch(body));
    }
    return Response.json(
      await executeResearch(body, {
        APIFY_TOKEN: process.env.APIFY_TOKEN,
        APIFY_ACTOR_ID: process.env.APIFY_ACTOR_ID,
      }),
    );
  } catch (error) {
    if (error instanceof CampaignBriefError) {
      return Response.json(
        { error: "Complete the three campaign questions.", issues: error.issues },
        { status: 400 },
      );
    }
    return Response.json(
      { error: "Research could not be completed." },
      { status: 500 },
    );
  }
}
