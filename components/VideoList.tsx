import {
  closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { useEffect, useState } from 'react'
import { send } from '@/lib/messages'
import { allTags, reorder } from '@/lib/playlist'
import type { Store } from '@/lib/useStore'
import TagFilter from './TagFilter'
import VideoRow from './VideoRow'

type Props = { store: Store; run: (action: Promise<unknown>) => void }

export default function VideoList({ store: { local, session }, run }: Props) {
  const [selected, setSelected] = useState<string | null>(null)
  const [order, setOrder] = useState(local.order)
  useEffect(() => setOrder(local.order), [local.order])

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const tags = allTags(local.videos)
  const filter = selected !== null && tags.includes(selected) ? selected : null
  const videos = order.flatMap((id) => {
    const video = local.videos[id]
    return video && (filter === null || video.tags.includes(filter)) ? [video] : []
  })
  const playing = new Set(Object.values(session.playback).map(({ id }) => id))

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    const [id, overId] = [String(active.id), String(over.id)]
    setOrder(reorder(order, id, overId))
    run(send('reorder', { id, overId }))
  }

  if (!local.order.length) {
    return (
      <div className="empty">
        <p>No saved videos yet. On YouTube, you can:</p>
        <ul>
          <li>press <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>S</kbd> on a video</li>
          <li>right-click a video or thumbnail</li>
          <li>hold <kbd>Alt</kbd> and click a thumbnail</li>
        </ul>
      </div>
    )
  }

  return (
    <>
      {tags.length > 0 && <TagFilter tags={tags} selected={filter} onSelect={setSelected} />}
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={videos.map(({ id }) => id)} strategy={verticalListSortingStrategy}>
          <ol className="list">
            {videos.map((video) => (
              <VideoRow
                key={video.id}
                video={video}
                playing={playing.has(video.id)}
                sortable={filter === null}
                suggestions={tags}
                run={run}
              />
            ))}
          </ol>
        </SortableContext>
      </DndContext>
    </>
  )
}
