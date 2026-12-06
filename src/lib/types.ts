export type SourceMode = "apify-live" | "fallback";
export type ResearchMode = "demo" | "live";

export type CampaignBrief = {
  business: string;
  audience: string;
  goal: string;
  seedHandle?: string;
};

export type InfluencerResult = {
  rank: number;
  handle: string;
  name: string;
  bio: string;
  profileUrl: string;
  followers?: number;
  engagementRate?: number;
  fitScore: number;
  scoreBreakdown?: {
    industryRelevance: number;
    audienceFit: number;
    activityEngagement: number;
    seedSimilarity: number;
  };
  fitReasons: string[];
  topics: string[];
  samplePost?: string;
  samplePostUrl?: string;
  publicContact?: string;
};

export type ResearchResponse = {
  brief: CampaignBrief;
  sourceMode: SourceMode;
  results: InfluencerResult[];
  generatedAt: string;
  warning?: string;
};

export type ExportRequest = {
  brief: CampaignBrief;
  sourceMode: SourceMode;
  results: InfluencerResult[];
};

export type ExportResponse = {
  mode: "google-sheets" | "csv";
  url?: string;
  csv?: string;
  warning?: string;
};
