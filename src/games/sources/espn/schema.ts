import { z } from "zod";

// Only the fields the mapping reads: ESPN can add others without breaking anything.

const competitorSchema = z.object({
  homeAway: z.enum(["home", "away"]),
  team: z.object({ abbreviation: z.string().min(1), displayName: z.string().min(1) }),
});

const competitionSchema = z.object({
  neutralSite: z.boolean(),
  venue: z
    .object({
      fullName: z.string().min(1),
      address: z.object({ city: z.string().optional(), country: z.string().optional() }).optional(),
    })
    .optional(),
  competitors: z.array(competitorSchema).length(2),
});

const eventSchema = z.object({
  id: z.string().min(1),
  // ESPN omits the seconds, as in "2026-09-15T00:15Z".
  date: z.iso.datetime({ precision: -1 }),
  timeValid: z.boolean(),
  season: z.object({ year: z.number().int() }),
  seasonType: z.object({ type: z.union([z.literal(2), z.literal(3)]) }),
  week: z.object({ number: z.number().int() }),
  competitions: z.tuple([competitionSchema]),
});

export const scheduleSchema = z.object({
  status: z.literal("success"),
  events: z.array(eventSchema),
});

export type EspnEvent = z.infer<typeof eventSchema>;
