import { router } from 'expo-router';
import { ArrowRight, Bookmark, Check, SlidersHorizontal, Star } from 'lucide-react-native';
import { useMemo, useState, type ReactNode } from 'react';
import { FlatList, Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { CountryFlag } from '@/components/roadmap/Medallion';
import { SegmentedControl } from '@/components/SegmentedControl';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { Tappable } from '@/components/Tappable';
import { Text } from '@/components/Text';
import { TextField } from '@/components/TextField';
import { FitTag, Tag, UniBadge } from '@/components/universities/parts';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { describeError } from '@/lib/api/errors';
import { useGoals } from '@/lib/api/learning';
import { useMe } from '@/lib/api/queries';
import { countryName, satRange, useUniversities, type University } from '@/lib/api/universities';
import { CONTINENTS, continentOf, fitOf, SAT_POLICY, usd, useSaveUniversity, useSavedUniversities, type Continent } from '@/lib/api/universitySection';
import { useNow } from '@/lib/clock';
import { formatDate, schoolDate } from '@/lib/schedule';

// The university section (the API's spec 24.5; the web's "/universities"):
// every listed university with search, sorts and filters, and the student's
// own list. Facts that weren't collected are left out of a filter's matches,
// never guessed. The dream university leads the page.

type Sort = 'rank' | 'cheapest' | 'hardest' | 'easiest' | 'deadline' | 'name';
const SORTS: { value: Sort; label: string }[] = [
  { value: 'rank', label: 'Best ranked' },
  { value: 'cheapest', label: 'Cheapest' },
  { value: 'hardest', label: 'Hardest to get in' },
  { value: 'easiest', label: 'Easiest to get in' },
  { value: 'deadline', label: 'Deadline soonest' },
  { value: 'name', label: 'A–Z' },
];
const BUDGETS = [
  { value: '', label: 'Any cost' },
  { value: '0', label: 'Free tuition' },
  { value: '10000', label: 'Under $10,000' },
  { value: '25000', label: 'Under $25,000' },
  { value: '50000', label: 'Under $50,000' },
];
// Check filters, by group: each a test on a university.
type Toggle = { key: string; label: string; test: (u: University) => boolean };
const MONEY: Toggle[] = [
  { key: 'aid', label: 'Need-based aid', test: (u) => !!u.facts?.aid.need_based },
  { key: 'scholarships', label: 'Scholarships', test: (u) => (u.facts?.aid.scholarships ?? 0) > 0 || !!u.facts?.aid.merit },
];
const ADMISSIONS: Toggle[] = [
  { key: 'sat', label: 'Takes the SAT', test: (u) => ['required', 'optional', 'accepted'].includes(u.sat?.policy ?? '') },
  { key: 'english', label: 'Bachelor’s in English', test: (u) => u.facts?.english_bachelors === 'all' || u.facts?.english_bachelors === 'some' },
];
const FULL: Toggle = { key: 'full', label: 'Full profiles only', test: (u) => !!u.facts?.full };
const TOGGLES = [...MONEY, ...ADMISSIONS, FULL];

type Filters = { budget: string; type: '' | 'public' | 'private'; on: string[] };
const NO_FILTERS: Filters = { budget: '', type: '', on: [] };

export default function UniversitiesScreen() {
  const colors = useColors();
  const today = schoolDate(useNow());
  const me = useMe().data;
  const student = me?.kind === 'student';
  const list = useUniversities();
  const goals = useGoals(student);
  const saved = useSavedUniversities(student);
  const [q, setQ] = useState('');
  const [tab, setTab] = useState<'all' | 'saved'>('all');
  const [sort, setSort] = useState<Sort>('rank');
  const [continent, setContinent] = useState<Continent | null>(null);
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [sheet, setSheet] = useState(false);

  const all = useMemo(() => list.data ?? [], [list.data]);
  const savedIds = useMemo(() => saved.data ?? [], [saved.data]);
  const dream = goals.data?.university_id ?? null;
  const target = goals.data?.target_total ?? null;

  const results = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let out = tab === 'saved' ? savedIds.map((id) => all.find((u) => u.id === id)).filter((u): u is University => !!u) : all;
    out = out.filter((u) => {
      if (continent && continentOf(u.country) !== continent) return false;
      if (filters.budget) {
        const t = u.facts?.tuition;
        if (!t || t.min > Number(filters.budget) || (filters.budget === '0' && t.max !== 0)) return false;
      }
      if (filters.type && u.facts?.type !== filters.type) return false;
      for (const t of TOGGLES) if (filters.on.includes(t.key) && !t.test(u)) return false;
      if (words.length) {
        const hay = `${u.name} ${u.short_name ?? ''} ${u.city ?? ''} ${countryName(u.country)}`.toLowerCase();
        if (!words.every((w) => hay.includes(w))) return false;
      }
      return true;
    });
    const last = (n: number | null | undefined) => n ?? Number.POSITIVE_INFINITY;
    const next = (u: University) => u.facts?.deadlines.find((d) => d >= today) ?? null;
    const by: Record<Sort, (a: University, b: University) => number> = {
      rank: (a, b) => last(a.qs?.rank) - last(b.qs?.rank),
      cheapest: (a, b) => last(a.facts?.tuition?.min) - last(b.facts?.tuition?.min),
      hardest: (a, b) => last(a.facts?.acceptance_rate) - last(b.facts?.acceptance_rate),
      easiest: (a, b) => (b.facts?.acceptance_rate ?? -1) - (a.facts?.acceptance_rate ?? -1),
      deadline: (a, b) => (next(a) ?? '9999').localeCompare(next(b) ?? '9999'),
      name: (a, b) => a.name.localeCompare(b.name),
    };
    // My list keeps its own order (newest first) until another sort is asked for.
    return tab === 'saved' && sort === 'rank' ? out : [...out].sort((a, b) => by[sort](a, b) || last(a.qs?.rank) - last(b.qs?.rank));
  }, [all, savedIds, tab, q, continent, filters, sort, today]);

  const count = (filters.budget ? 1 : 0) + (filters.type ? 1 : 0) + filters.on.length;
  const dreamU = dream ? all.find((u) => u.id === dream) : undefined;
  const open = (id: string) => router.push({ pathname: '/universities/[id]', params: { id } });

  const header = (
    <View style={{ gap: 12, paddingBottom: 12 }}>
      <Text variant="subhead" style={{ color: colors.ink2 }}>
        {list.data ? `${all.length.toLocaleString('en-US')} universities: costs, admissions and visas, each with its source.` : 'Costs, admissions and visas, each with its source.'}
      </Text>
      {dreamU && tab === 'all' && !q && (
        <Tappable onPress={() => open(dreamU.id)} radius={20} rippleColor="rgba(255,255,255,0.18)" surfaceStyle={{ flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.primaryDeep, padding: 14 }} accessibilityRole="button" accessibilityLabel={`Your dream university: ${dreamU.name}`}>
          <UniBadge id={dreamU.id} name={dreamU.name} logo={dreamU.logo_url} size={48} dream />
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <Icon as={Star} size={12} color="#f5cf4a" fill="#f5cf4a" />
              <Text variant="micro" style={{ color: '#f5cf4a' }}>
                Your dream university
              </Text>
            </View>
            <Text variant="headline" numberOfLines={1} style={{ color: '#ffffff' }}>
              {dreamU.name}
            </Text>
            <Text variant="footnote" numberOfLines={1} style={{ color: 'rgba(255,255,255,0.72)' }}>
              {[dreamU.city, countryName(dreamU.country)].filter(Boolean).join(', ')}
            </Text>
          </View>
          <Icon as={ArrowRight} size={18} color="#ffffff" />
        </Tappable>
      )}
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}>
          <TextField label="University, city or country" value={q} onChangeText={setQ} autoCapitalize="none" autoCorrect={false} returnKeyType="search" on="bg" />
        </View>
        <Tappable onPress={() => setSheet(true)} radius={14} surfaceStyle={{ width: 56, height: 56, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: count ? colors.accent : colors.line }} accessibilityRole="button" accessibilityLabel={count ? `Filters, ${count} on` : 'Filters'}>
          <Icon as={SlidersHorizontal} size={20} color={count ? colors.accent : colors.ink} />
          {count > 0 && (
            <View style={{ position: 'absolute', top: 6, right: 6, minWidth: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary }}>
              <Text variant="caption" style={{ color: colors.onPrimary, fontVariant: ['tabular-nums'] }}>
                {count}
              </Text>
            </View>
          )}
        </Tappable>
      </View>
      {student && (
        <SegmentedControl
          accessibilityLabel="Which universities"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'all', label: 'All' },
            { value: 'saved', label: `My list · ${savedIds.length}` },
          ]}
        />
      )}
      <Row>
        {SORTS.map((s) => (
          <Chip key={s.value} label={s.label} selected={sort === s.value} onPress={() => setSort(s.value)} />
        ))}
      </Row>
      <Row>
        <Chip label="Everywhere" selected={!continent} onPress={() => setContinent(null)} />
        {CONTINENTS.map((c) => (
          <Chip key={c} label={c} selected={continent === c} onPress={() => setContinent(continent === c ? null : c)} />
        ))}
      </Row>
      {list.data && results.length > 0 && (
        <Text variant="footnote" style={{ color: colors.ink2 }}>
          {results.length.toLocaleString('en-US')} {results.length === 1 ? 'university' : 'universities'}
          {count > 0 ? ' · only those whose figures were collected' : ''}
        </Text>
      )}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <FlatList
        data={list.data ? results : []}
        keyExtractor={(u) => u.id}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        ItemSeparatorComponent={Gap}
        initialNumToRender={8}
        windowSize={7}
        ListHeaderComponent={header}
        ListEmptyComponent={
          list.isPending ? (
            <View style={{ gap: 12 }}>
              <Skeleton height={170} radius={20} />
              <Skeleton height={170} radius={20} />
              <Skeleton height={170} radius={20} />
            </View>
          ) : list.isError ? (
            <ErrorState title="Couldn’t load the universities" message={describeError(list.error)} onRetry={() => void list.refetch()} retrying={list.isFetching} />
          ) : tab === 'saved' && savedIds.length === 0 ? (
            <EmptyState icon={Bookmark} title="Your list is empty" message="Save universities you’re thinking about: they’ll be here to come back to." />
          ) : (
            <EmptyState picture="emptySaved" title="No university matches" message={count ? 'Try fewer filters. Universities whose figures weren’t collected yet don’t match a filter on them.' : 'Try other words.'} />
          )
        }
        renderItem={({ item: u }) => <UniCard u={u} saved={savedIds.includes(u.id)} dream={u.id === dream} target={target} student={student} today={today} onPress={() => open(u.id)} />}
      />
      {sheet && <FilterSheet filters={filters} onChange={setFilters} results={results} onClose={() => setSheet(false)} />}
    </View>
  );
}

const Gap = () => <View style={{ height: 12 }} />;

/** A row of chips that scrolls sideways to the screen's edges. */
function Row({ children }: { children: ReactNode }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ marginHorizontal: -16 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
      {children}
    </ScrollView>
  );
}

function UniCard({ u, saved, dream, target, student, today, onPress }: { u: University; saved: boolean; dream: boolean; target: number | null; student: boolean; today: string; onPress: () => void }) {
  const colors = useColors();
  const save = useSaveUniversity();
  const f = u.facts;
  const cost = usd(f?.tuition);
  const fit = fitOf(target, u.sat, f?.acceptance_rate);
  const range = satRange(u.sat);
  const next = f?.deadlines.find((d) => d >= today);
  const aid = f?.aid.full_need ? 'Meets full need' : f?.aid.need_based ? 'Need-based aid' : (f?.aid.scholarships ?? 0) > 0 ? `${f!.aid.scholarships} ${f!.aid.scholarships === 1 ? 'scholarship' : 'scholarships'}` : f?.aid.merit ? 'Merit scholarships' : null;
  const place = [u.city, f?.region ?? countryName(u.country)].filter(Boolean).join(', ');
  return (
    <View>
      <Tappable
        onPress={onPress}
        radius={20}
        surfaceStyle={{ borderWidth: 1, borderColor: dream ? colors.gold : colors.line, backgroundColor: colors.surface, padding: 14, gap: 10 }}
        accessibilityRole="button"
        accessibilityLabel={`${u.name}, ${place}. ${u.qs ? `QS ${u.qs.display}. ` : ''}${cost ? (cost === 'Free' ? 'Free tuition' : `${cost} a year`) : 'Cost not collected yet'}${fit ? `. ${fit.label}` : ''}`}>
        <View style={{ flexDirection: 'row', gap: 12, paddingRight: student ? 36 : 0 }}>
          <UniBadge id={u.id} name={u.name} logo={u.logo_url} size={44} dream={dream} />
          <View style={{ flex: 1, gap: 3 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {u.qs && <Tag fg={colors.accent} bg={colors.accentTint}>{`QS #${u.qs.display.replace(/^=/, '')}`}</Tag>}
              {dream && <Tag fg={colors.watch} bg={colors.watchTint}>Dream</Tag>}
              {f?.full && <Tag fg={colors.good} bg={colors.goodTint}>Full profile</Tag>}
            </View>
            <Text variant="headline" numberOfLines={2} style={{ color: colors.ink }}>
              {u.name}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <CountryFlag code={u.country} size={16} />
              <Text variant="footnote" numberOfLines={1} style={{ color: colors.ink2, flex: 1 }}>
                {place}
              </Text>
            </View>
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
          {cost ? (
            <>
              <Text variant="title2" style={{ color: colors.ink, fontVariant: ['tabular-nums'] }}>
                {cost}
              </Text>
              <Text variant="footnote" style={{ color: colors.ink3 }}>
                {cost === 'Free' ? 'tuition' : 'a year'}
              </Text>
            </>
          ) : (
            <Text variant="footnote" style={{ color: colors.ink3 }}>
              Cost not collected yet
            </Text>
          )}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {aid && <Tag fg={colors.good} bg={colors.goodTint}>{aid}</Tag>}
          {f?.acceptance_rate != null && <Tag>{`${Math.max(1, Math.round(f.acceptance_rate * 100))}% admitted`}</Tag>}
          {range ? <Tag>{`SAT ${range.p25}–${range.p75}`}</Tag> : u.sat && u.sat.policy !== 'unknown' ? <Tag>{SAT_POLICY[u.sat.policy]}</Tag> : null}
          {fit && <FitTag fit={fit} />}
          {next && <Tag>{`Apply by ${formatDate(next).slice(5)}`}</Tag>}
        </View>
      </Tappable>
      {student && (
        <Pressable
          onPress={() => {
            haptics.selection();
            save.mutate({ id: u.id, on: !saved });
          }}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityState={{ selected: saved }}
          accessibilityLabel={saved ? `Remove ${u.name} from my list` : `Save ${u.name} to my list`}
          style={{ position: 'absolute', top: 8, right: 8, width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: saved ? colors.accentTint : 'transparent' }}>
          <Icon as={Bookmark} size={20} color={saved ? colors.accent : colors.ink3} fill={saved ? colors.accent : 'none'} />
        </Pressable>
      )}
    </View>
  );
}

/** The filters, in groups, on a sheet; what each would leave is counted among what the others leave. */
function FilterSheet({ filters, onChange, results, onClose }: { filters: Filters; onChange: (f: Filters) => void; results: University[]; onClose: () => void }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const count = (filters.budget ? 1 : 0) + (filters.type ? 1 : 0) + filters.on.length;
  const toggle = (key: string) => onChange({ ...filters, on: filters.on.includes(key) ? filters.on.filter((k) => k !== key) : [...filters.on, key] });
  const check = (t: Toggle) => {
    const on = filters.on.includes(t.key);
    const left = on ? results.length : results.filter(t.test).length;
    return (
      <Pressable key={t.key} onPress={() => toggle(t.key)} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={`${t.label}, ${left}`} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 22, height: 22, borderRadius: 6, alignItems: 'center', justifyContent: 'center', borderWidth: on ? 0 : 2, borderColor: colors.lineStrong, backgroundColor: on ? colors.primary : 'transparent' }}>{on && <Icon as={Check} size={15} color={colors.onPrimary} strokeWidth={3} />}</View>
        <Text variant="callout" weight={on ? 'bold' : 'medium'} style={{ color: colors.ink, flex: 1 }}>
          {t.label}
        </Text>
        <Text variant="footnote" style={{ color: colors.ink3, fontVariant: ['tabular-nums'] }}>
          {left.toLocaleString('en-US')}
        </Text>
      </Pressable>
    );
  };
  const group = (title: string, children: ReactNode) => (
    <View style={{ gap: 6, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.line }}>
      <Text variant="micro" accessibilityRole="header" style={{ color: colors.ink3 }}>
        {title}
      </Text>
      {children}
    </View>
  );
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' }} onPress={onClose} accessibilityLabel="Close" />
      <View style={{ maxHeight: '82%', backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingTop: 10 }}>
        <View style={{ alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: colors.lineStrong }} />
        <Text variant="title3" accessibilityRole="header" style={{ color: colors.ink, paddingHorizontal: 20, paddingVertical: 10 }}>
          Filters
        </Text>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 20 }}>
          {group(
            'Tuition a year',
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }} accessibilityRole="radiogroup">
              {BUDGETS.map((b) => (
                <Chip key={b.value} label={b.label} selected={filters.budget === b.value} onPress={() => onChange({ ...filters, budget: b.value })} />
              ))}
            </View>,
          )}
          {group('Money help', MONEY.map(check))}
          {group('Admissions', ADMISSIONS.map(check))}
          {group(
            'Type',
            <View style={{ flexDirection: 'row', gap: 8 }} accessibilityRole="radiogroup">
              {(
                [
                  ['', 'Any'],
                  ['public', 'Public'],
                  ['private', 'Private'],
                ] as const
              ).map(([value, label]) => (
                <Chip key={label} label={label} selected={filters.type === value} onPress={() => onChange({ ...filters, type: value })} />
              ))}
            </View>,
          )}
          {group(
            'Profile',
            <>
              {check(FULL)}
              <Text variant="caption" weight="medium" style={{ color: colors.ink3 }}>
                Costs, admissions and aid researched in full. The rest have their basics so far.
              </Text>
            </>,
          )}
        </ScrollView>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20, paddingTop: 10, paddingBottom: insets.bottom + 14, borderTopWidth: 1, borderTopColor: colors.line }}>
          <Button label="Clear all" variant="plain" onPress={() => onChange(NO_FILTERS)} disabled={count === 0} />
          <View style={{ flex: 1 }}>
            <Button label={`Show ${results.length.toLocaleString('en-US')} ${results.length === 1 ? 'university' : 'universities'}`} onPress={onClose} />
          </View>
        </View>
      </View>
    </Modal>
  );
}
