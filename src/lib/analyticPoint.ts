/** One row for deck.gl hex / heatmap layers. */
export type AnalyticPoint = {
  position: [number, number];
  weight: number;
  complaintType?: string;
};
