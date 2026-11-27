import { ArrowUpRight, Clock3, ListOrdered, Trophy, UsersRound } from "lucide-react";

export default function Dashboard({ programCount, minutes, participantCount, achieverCount, completed, label, onSelect }: {
  programCount: number;
  minutes: number;
  participantCount: number;
  achieverCount: number;
  completed: number;
  label: (name: string) => string;
  onSelect: (page: string) => void;
}) {
  const metrics = [
    { name: "Programs", Icon: ListOrdered, value: programCount },
    { name: "Duration", Icon: Clock3, value: minutes },
    { name: "Participants", Icon: UsersRound, value: participantCount },
    { name: "Achievers", Icon: Trophy, value: achieverCount },
  ];

  return (
    <div className="dashboard">
      <div className="heading"><h1>{label("Dashboard")}</h1></div>
      <div className="dashboard-tiles">
        {metrics.map(({ name, value, Icon }) => {
          const linksToPage = name !== "Duration";
          const content = <>
            <span className="metric-icons">
              <Icon size={23} aria-hidden="true" />
              {linksToPage && <ArrowUpRight size={17} aria-hidden="true" />}
            </span>
            <span className="metric-label">{label(name)}</span>
            <strong className="metric-value">{value}{!linksToPage && <small> min</small>}</strong>
          </>;
          const tone = name.toLowerCase();
          return linksToPage
            ? <button key={name} type="button" className="metric-tile" data-metric={tone}
                onClick={() => onSelect(name)}>{content}</button>
            : <div key={name} className="metric-tile" data-metric={tone}>{content}</div>;
        })}
      </div>
      <section className="dashboard-progress" aria-labelledby="dashboard-progress-title">
        <div className="heading">
          <h2 id="dashboard-progress-title">Program progress</h2>
          <span>{completed} of {programCount} completed</span>
        </div>
        <progress max={programCount || 1} value={completed} aria-labelledby="dashboard-progress-title" />
      </section>
    </div>
  );
}
