import { useRef, useCallback } from 'react';
import toast from 'react-hot-toast';
import { useDocument } from '@/hooks/useFirestore';
import { useLongPress } from '@/hooks/useLongPress';
import { Button } from '@/components/ui/button';
import Skeleton from '@/components/ui/Skeleton';
import { formatUncheckedSajdaReminder, getUncheckedSajdaJuz } from '@/lib/sajda';
import { getOppositeThemeToastStyle, SAJDA_REMINDER_TOAST_DURATION_MS } from '@/lib/toast';
import { BookOpen, Minus, Plus } from 'lucide-react';

const MAX_QUARTERS = 120;

function quartersToJuz(q) {
  return { juz: Math.floor(q / 4), fraction: q % 4 };
}

function pickVariant(variants, seed) {
  return variants[Math.abs(seed) % variants.length];
}

/**
 * Clear progress copy: what you've finished + where to continue.
 * Language varies by milestone so the same state always reads the same way,
 * but different stages feel natural rather than formulaic.
 */
function formatProgress(q) {
  if (q <= 0) {
    return {
      title: "Let's begin",
      subtitle: 'Start from the beginning of Juz 1',
    };
  }

  if (q >= MAX_QUARTERS) {
    return {
      title: 'Khatam complete',
      subtitle: "You've finished the full Quran — mashaAllah",
    };
  }

  const completedJuz = Math.floor(q / 4);
  const frac = q % 4;
  const currentJuz = completedJuz + 1;

  if (frac === 0) {
    return pickVariant(
      [
        {
          title: `Finished Juz ${completedJuz}`,
          subtitle: `Continue from the start of Juz ${completedJuz + 1}`,
        },
        {
          title: `Juz ${completedJuz} complete`,
          subtitle: `Begin Juz ${completedJuz + 1} next`,
        },
        {
          title: `You've read Juz ${completedJuz}`,
          subtitle: `Pick up from Juz ${completedJuz + 1}`,
        },
      ],
      completedJuz,
    );
  }

  if (frac === 1) {
    return pickVariant(
      [
        {
          title: `Quarter into Juz ${currentJuz}`,
          subtitle: `Continue from the second quarter of Juz ${currentJuz}`,
        },
        {
          title: `First quarter of Juz ${currentJuz} done`,
          subtitle: `Resume after the first quarter`,
        },
      ],
      currentJuz,
    );
  }

  if (frac === 2) {
    return pickVariant(
      [
        {
          title: `Halfway through Juz ${currentJuz}`,
          subtitle: `Continue from the second half of Juz ${currentJuz}`,
        },
        {
          title: `First half of Juz ${currentJuz} read`,
          subtitle: `Pick up from mid-Juz ${currentJuz}`,
        },
      ],
      currentJuz,
    );
  }

  return pickVariant(
    [
      {
        title: `Three-quarters into Juz ${currentJuz}`,
        subtitle: `Finish the last quarter of Juz ${currentJuz}`,
      },
      {
        title: `Almost through Juz ${currentJuz}`,
        subtitle: `Continue from the final quarter`,
      },
    ],
    currentJuz,
  );
}

function formatLastUpdated(value) {
  if (!value) return null;

  const date = typeof value?.toDate === 'function'
    ? value.toDate()
    : new Date(value);

  if (Number.isNaN(date.getTime())) return null;

  const today = new Date();
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const startOfUpdatedDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const dayDifference = Math.max(0, Math.floor((startOfToday - startOfUpdatedDate) / 86400000));

  if (dayDifference === 0) return 'today';
  if (dayDifference === 1) return 'yesterday';

  return `${dayDifference} days ago`;
}

export default function QuranTracker() {
  const { data, loading, save } = useDocument('quran/progress');
  const buttonDoc = useDocument('sajda/tilawatButtons');

  const storedJuz = data?.juz ?? 0;
  const storedFraction = data?.fraction ?? 0;
  const storedQuarters = storedJuz * 4 + storedFraction;
  const currentQuarters = Math.max(0, Math.min(storedQuarters, MAX_QUARTERS));
  const progress = formatProgress(currentQuarters);
  const lastUpdated = formatLastUpdated(data?.updatedAt);

  const quartersRef = useRef(currentQuarters);
  quartersRef.current = currentQuarters;

  const handleIncrement = useCallback(() => {
    let next = Math.min(quartersRef.current + 1, MAX_QUARTERS);
    quartersRef.current = next;
    const { juz, fraction } = quartersToJuz(next);
    const missingSajda = getUncheckedSajdaJuz(buttonDoc.data?.pressed, juz);
    const reminderMessage = formatUncheckedSajdaReminder(missingSajda);

    if (reminderMessage) {
      toast(reminderMessage, {
        id: 'sajda-tilawat-reminder',
        duration: SAJDA_REMINDER_TOAST_DURATION_MS,
        style: getOppositeThemeToastStyle(),
      });
    }

    save({ juz, fraction, updatedAt: Date.now() }).catch(() => toast.error('Failed to update'));
  }, [buttonDoc.data?.pressed, save]);

  const handleDecrement = useCallback(() => {
    let next = Math.max(quartersRef.current - 1, 0);
    quartersRef.current = next;
    const { juz, fraction } = quartersToJuz(next);
    save({ juz, fraction, updatedAt: Date.now() }).catch(() => toast.error('Failed to update'));
  }, [save]);

  const incrementPress = useLongPress(handleIncrement);
  const decrementPress = useLongPress(handleDecrement);

  if (loading) {
    return <div className="space-y-4 py-4"><Skeleton className="h-16 w-full rounded-2xl" /></div>;
  }

  return (
    <div className="pt-4 pb-2">
      <div className="flex items-center justify-between bg-secondary/30 p-6 rounded-3xl border border-border/50">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
            <BookOpen className="w-6 h-6" />
          </div>
          <div className="min-w-0 pr-2">
            <h3 className="text-xl sm:text-2xl font-display font-semibold text-foreground leading-tight">
              {progress.title}
            </h3>
            <p className="text-sm text-muted-foreground font-medium mt-0.5">
              {progress.subtitle}
            </p>
            {lastUpdated && (
              <p className="mt-1 text-[11px] font-medium leading-none text-accent-foreground/70">
                Last updated {lastUpdated}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            className="w-12 h-12 rounded-2xl border-border/50 shadow-sm select-none touch-none"
            {...decrementPress}
          >
            <Minus className="w-5 h-5" />
          </Button>
          <Button
            className="w-12 h-12 rounded-2xl shadow-sm bg-primary hover:bg-primary/90 text-primary-foreground select-none touch-none"
            size="icon"
            {...incrementPress}
          >
            <Plus className="w-5 h-5" />
          </Button>
        </div>
      </div>

      <div className="mt-6 px-2">
        <div className="w-full h-3 bg-secondary rounded-full overflow-hidden">
          <div
            className="h-full bg-primary transition-all duration-300 ease-out rounded-full"
            style={{ width: `${(currentQuarters / MAX_QUARTERS) * 100}%` }}
          />
        </div>
        <div className="flex justify-between text-xs text-muted-foreground mt-2 px-1 font-medium">
          <span>Start</span>
          <span>Juz 30</span>
        </div>
      </div>
    </div>
  );
}
