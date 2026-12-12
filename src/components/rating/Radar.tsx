import Svg, { Circle, Line, Polygon, Text as SvgText } from 'react-native-svg';

import { useColors, withAlpha } from '@/design/colors';
import { fonts } from '@/design/typography';
import { CRITERIA, points, type Criterion, type RatingScores } from '@/lib/api/rating';

// The five things as a five-sided chart (the web's rating/Radar): one corner
// each, 0 at the centre and 10 at the edge. A picture of the shape; the
// numbers are beside it in the list, so nothing is said here alone.

const R = 74;
const CX = 140;
const CY = 98;
const corner = (i: number, r: number): [number, number] => {
  const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
  return [CX + r * Math.cos(a), CY + r * Math.sin(a)];
};
const ring = (r: number) =>
  CRITERIA.map((_, i) =>
    corner(i, r)
      .map((n) => n.toFixed(1))
      .join(','),
  ).join(' ');
const at = (scores: RatingScores, key: Criterion) => (R * Math.max(0, Math.min(10, scores[key]))) / 10;

export function Radar({ scores, labels, width = 250 }: { scores: RatingScores; /** Each corner's word. */ labels: Record<Criterion, string>; width?: number }) {
  const colors = useColors();
  const shape = CRITERIA.map((c, i) =>
    corner(i, at(scores, c))
      .map((n) => n.toFixed(1))
      .join(','),
  ).join(' ');
  return (
    <Svg viewBox="0 0 280 200" width={width} height={(width * 200) / 280} accessible accessibilityRole="image" accessibilityLabel={CRITERIA.map((c) => `${labels[c]} ${points(scores[c])}`).join(', ')}>
      {[0.25, 0.5, 0.75, 1].map((f) => (
        <Polygon key={f} points={ring(R * f)} fill="none" stroke={colors.line} strokeWidth={1} />
      ))}
      {CRITERIA.map((c, i) => {
        const [x, y] = corner(i, R);
        return <Line key={c} x1={CX} y1={CY} x2={x} y2={y} stroke={colors.line} strokeWidth={1} />;
      })}
      <Polygon points={shape} fill={withAlpha(colors.primary, 0.22)} stroke={colors.primary} strokeWidth={2} strokeLinejoin="round" />
      {CRITERIA.map((c, i) => {
        const [x, y] = corner(i, at(scores, c));
        const [lx, ly] = corner(i, R + 15);
        return [
          <Circle key={`${c}-dot`} cx={x} cy={y} r={3} fill={colors.primary} />,
          <SvgText key={`${c}-word`} x={lx} y={ly + 3.5} textAnchor={Math.abs(lx - CX) < 4 ? 'middle' : lx > CX ? 'start' : 'end'} fontSize={10.5} fontFamily={fonts.bold} fill={colors.ink2}>
            {labels[c]}
          </SvgText>,
        ];
      })}
    </Svg>
  );
}
