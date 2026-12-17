type Props = { tags: string[]; selected: string | null; onSelect: (tag: string | null) => void }

export default function TagFilter({ tags, selected, onSelect }: Props) {
  return (
    <div className="filter" role="group" aria-label="Filter by tag">
      {[null, ...tags].map((tag) => (
        <button
          key={tag === null ? 'all' : `tag:${tag}`}
          className="chip"
          aria-pressed={selected === tag}
          onClick={() => onSelect(tag)}
        >
          {tag ?? 'All'}
        </button>
      ))}
    </div>
  )
}
