export interface Site {
  name: string;
  status: 'waiting' | 'ready' | 'unusable';
  message: string | null;
  pages: number;
  recipes: number;
}

export interface SiteList {
  sites: Site[];
  per_site: number;
  dishes: number;
  looked_at: number;
  to_look_at: number;
}

export interface Dish {
  name: string;
  sites: number;
  sweet: boolean;
  chosen: boolean;
  minutes: number | null;
  protein: number | null;
  options: string[];
}

export interface DishList {
  target: number;
  options: string[];
  have: Record<string, number>;
  found: number;
  dishes: Dish[];
}
