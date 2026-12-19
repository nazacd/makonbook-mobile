import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';

import { Journey, JourneyPending, StopNode } from '@/components/roadmap/JourneyMap';
import { describeError } from '@/lib/api/errors';
import { useRoadmap, type Roadmap, type RoadmapUnit } from '@/lib/api/roadmaps';
import { notify } from '@/lib/confirm';
import { useOldFoundation } from '@/lib/roadmap/courses';
import type { MapCountry } from '@/lib/roadmap/journey';

// The journey (the web's RoadmapMap), drawn by the shared map
// (components/roadmap/JourneyMap): a night map scrolled bottom to top: the
// start, each country's stops (a university each, a unit of the course) along
// a lit path, a border wall into every next country, the goal at the top.
// Done stops are gold, the current one has a halo, later ones are locked.
// Free accounts see the countries after the first behind a closed gate.
// The old Foundation roadmap leads to the new course while it is on.

export default function RoadmapScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const replaced = useOldFoundation(id);
  const roadmap = useRoadmap(id);
  if (replaced) return <Redirect href="/foundation" />;
  if (replaced == null || !roadmap.data) return <JourneyPending error={roadmap.isError ? describeError(roadmap.error) : null} onRetry={() => roadmap.refetch()} retrying={roadmap.isFetching} />;
  return <RoadmapJourney r={roadmap.data} />;
}

function RoadmapJourney({ r }: { r: Roadmap }) {
  const countries = useMemo<MapCountry<RoadmapUnit>[]>(() => {
    const units = new Map(r.units.map((u) => [u.id, u]));
    return r.countries.map((c) => ({
      name: c.name,
      code: c.code,
      locked: units.get(c.units[0]!)?.lock === 'enrolled_only',
      nodes: c.units
        .map((id) => units.get(id))
        .filter((u): u is RoadmapUnit => !!u)
        .map((u) => ({ key: u.id, kind: 'stop' as const, item: u })),
    }));
  }, [r]);
  const lastDone = [...r.units].reverse().find((u) => u.status === 'done') ?? null;
  const currentUnit = r.current ? r.units.find((u) => u.id === r.current!.unit_id) : undefined;
  const countryOf = (unitId: string) => Math.max(0, r.countries.findIndex((c) => c.units.includes(unitId)));

  const open = (u: RoadmapUnit) => {
    if (u.lock === 'enrolled_only') {
      notify({
        title: 'The rest of the journey is locked',
        message: 'Free accounts travel through the first country. Enrol at SATMAKON to continue the journey, with every lesson, level check and homework.',
      });
    } else if (u.status !== 'locked') router.push({ pathname: '/roadmap/[id]/unit/[unitId]', params: { id: r.id, unitId: u.id } });
  };

  return (
    <Journey
      title={r.title}
      progress={{ done: r.lessons_done, total: r.lessons_total }}
      total={r.lessons_total}
      countries={countries}
      currentKey={currentUnit?.id ?? null}
      reachedKey={currentUnit?.id ?? lastDone?.id ?? null}
      complete={!r.current && r.lessons_done === r.lessons_total}
      next={
        r.current && currentUnit
          ? {
              university: currentUnit.stop.university,
              logo: currentUnit.stop.logo_url,
              country: countryOf(currentUnit.id),
              title: r.current.unit_title,
              subtitle: r.current.university,
              label: `Continue: ${r.current.lesson_title}`,
              onPress: () => router.push({ pathname: '/roadmap/[id]/lesson/[lessonId]', params: { id: r.id, lessonId: r.current!.lesson_id } }),
            }
          : null
      }
      renderPlace={(p, current) => {
        const u = p.item;
        const state = u.status === 'done' ? 'done' : u.status === 'open' ? 'open' : 'locked';
        const lessonsDone = u.lessons.filter((l) => l.status === 'done').length;
        return (
          <StopNode
            x={p.x}
            y={p.y}
            number={p.index + 1}
            title={u.title}
            university={u.stop.university}
            logo={u.stop.logo_url}
            state={state}
            country={p.country}
            current={current}
            label={`Stop ${p.index + 1}: ${u.title}, ${u.stop.university}. ${state === 'done' ? 'Done' : state === 'open' ? `${lessonsDone} of ${u.lessons.length} lessons done` : u.lock === 'enrolled_only' ? 'For SATMAKON students' : 'Locked'}`}
            onOpen={() => open(u)}
          />
        );
      }}
    />
  );
}
