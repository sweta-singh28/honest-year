import { writeStory } from "@/server/analyst";
import { createRoute } from "@/server/route";
import { requests } from "@/server/schemas";

export const maxDuration = 60;

export const POST = createRoute(requests.story, writeStory);
