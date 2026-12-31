import { useState } from 'react';
import { SeasonPicker } from './SeasonPicker';
import { UpdatedTime } from './UpdatedTime';

interface Props {
  season: number;
  lastUpdated: string;
  onReset: () => void;
  /** Whether the standings show who has qualified and who is out. */
  certainty?: boolean;
}

export function Header({ season, lastUpdated, onReset, certainty = true }: Props) {
  const [copied, setCopied] = useState(false);

  async function share() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Copy this link to share your scenario:', window.location.href);
    }
  }

  return (
    <header className="header">
      <h1>Race to the WTA Finals {season}</h1>
      <p className="intro">
        {`Live standings and projections for the ${season} Race to the WTA Finals${certainty ? ': who has qualified, who is out, and what each player still needs' : ''}. Pick results for the remaining tournaments to see how the race could finish, then share your scenario.`}
      </p>
      <SeasonPicker season={season} path="/" />
      <UpdatedTime iso={lastUpdated} />
      <div className="actions">
        <button type="button" onClick={share}>{copied ? 'Link copied' : 'Share'}</button>
        <button type="button" onClick={onReset}>Reset</button>
      </div>
    </header>
  );
}
