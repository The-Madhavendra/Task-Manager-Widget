import { PriorityMapData } from "@/types/priorityMap";

export const INITIAL_PRIORITY_DATA: PriorityMapData = {
  layers: [
    {
      id: "high_priority",
      title: "High Priority",
      color: "#f43f5e", // Rose / Crimson
      time_commitment: "3 hr / day",
      time_commitment_config: {
        period: "daily",
        hours: 3,
        minutes: 0
      },
      active_id: "research",
      cards: [
        {
          id: "research",
          title: "Research",
          description: "AI safety evaluation project",
          time_commitment: "3:00 hrs / day",
          time_commitment_config: {
            period: "daily",
            hours: 3,
            minutes: 0
          },
          completed: false,
          deadline_history: [
            {
              deadline: "2026-10-10",
              reason: "Initial deadline",
              created_on: "2026-10-01T09:00:00+05:30"
            },
            {
              deadline: "2026-10-15",
              reason: "Needed more baseline testing",
              created_on: "2026-10-08T14:30:00+05:30"
            },
            {
              deadline: "2026-10-18",
              reason: "Prompt evaluation criteria changed",
              created_on: "2026-10-15T18:00:00+05:30"
            }
          ]
        },
        {
          id: "job_search",
          title: "Job Search",
          description: "Find suitable data science opportunities",
          time_commitment: "2:00 hrs / week",
          time_commitment_config: {
            period: "weekly",
            hours: 2,
            minutes: 0
          },
          completed: false,
          deadline_history: []
        }
      ]
    },
    {
      id: "dream_growth",
      title: "Dream / Growth",
      color: "#eab308", // Amber
      time_commitment: "7 hr / week",
      time_commitment_config: {
        period: "weekly",
        hours: 7,
        minutes: 0
      },
      active_id: "japanese",
      cards: [
        {
          id: "japanese",
          title: "Japanese",
          description: "Build long-term Japanese ability",
          time_commitment: "0:45 hrs / day",
          time_commitment_config: {
            period: "daily",
            hours: 0,
            minutes: 45
          },
          completed: false,
          deadline_history: []
        },
        {
          id: "reading",
          title: "Reading",
          description: "Read foundational AI alignment papers",
          time_commitment: "2:00 hrs / week",
          time_commitment_config: {
            period: "weekly",
            hours: 2,
            minutes: 0
          },
          completed: false,
          deadline_history: []
        }
      ]
    },
    {
      id: "exploration",
      title: "Exploration",
      color: "#3b82f6", // Vibrant Blue
      time_commitment: "10 hr / month",
      time_commitment_config: {
        period: "monthly",
        hours: 10,
        minutes: 0
      },
      active_id: "career_options",
      cards: [
        {
          id: "career_options",
          title: "Career Options",
          description: "Explore opportunities and alternative paths",
          time_commitment: "1:00 hr / week",
          completed: false,
          deadline_history: []
        },
        {
          id: "msc_fellowships",
          title: "MSc Fellowships",
          description: "Explore research scholarships and labs",
          time_commitment: "Scout bi-weekly",
          completed: false,
          deadline_history: []
        }
      ]
    }
  ]
};
