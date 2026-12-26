import { Check, RecipeRow } from './recipe';

export interface Stage {
  name: string;
  dishes: string[];
}

export interface RoadmapData {
  title: string;
  goal: string;
  stages: Stage[];
}

/** A check that is not "needed" is only advice. */
export type RoadmapCheck = Check & { needed: boolean };

/** RecipeRow without the number of roadmaps. */
export type Dish = Omit<RecipeRow, 'roadmaps'>;

export interface RoadmapDetail {
  id: string;
  status: 'draft' | 'published';
  data: RoadmapData;
  dishes: Dish[];
  checks: RoadmapCheck[];
}

export interface RoadmapRow {
  id: string;
  title: string;
  goal: string;
  status: 'draft' | 'published';
  stages: number;
  dishes: number;
  problems: number;
}
