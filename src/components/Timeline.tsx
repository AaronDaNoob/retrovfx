import React, { useState } from 'react'

export interface TimelineClip {
  id: string
  name: string
  start: number
  duration: number
  type: 'video' | 'audio' | 'text'
  content?: string
}

export const Timeline: React.FC<{ clips: TimelineClip[]; onAddClip: (clip: TimelineClip) => void }> = ({ clips, onAddClip }) => {
  const [activeTab, setActiveTab] = useState<'timeline' | 'text' | 'transitions' | 'speed'>('timeline')

  return (
    <div className="bg-[#18181b] border-t border-[#27272a] text-zinc-200 p-3 select-none">
      <div className="flex items-center space-x-4 mb-2 border-b border-[#27272a] pb-2 text-xs font-medium">
        <button onClick={() => setActiveTab('timeline')} className={`px-3 py-1 rounded ${activeTab === 'timeline' ? 'bg-indigo-600 text-white' : 'hover:bg-zinc-800'}`}>Timeline</button>
        <button onClick={() => setActiveTab('text')} className={`px-3 py-1 rounded ${activeTab === 'text' ? 'bg-indigo-600 text-white' : 'hover:bg-zinc-800'}`}>Text & Titles</button>
        <button onClick={() => setActiveTab('transitions')} className={`px-3 py-1 rounded ${activeTab === 'transitions' ? 'bg-indigo-600 text-white' : 'hover:bg-zinc-800'}`}>Transitions</button>
        <button onClick={() => setActiveTab('speed')} className={`px-3 py-1 rounded ${activeTab === 'speed' ? 'bg-indigo-600 text-white' : 'hover:bg-zinc-800'}`}>Speed Ramping</button>
      </div>

      {activeTab === 'timeline' && (
        <div className="space-y-2">
          <div className="flex justify-between items-center text-xs text-zinc-400">
            <span>Multi-Track Timeline (CapCut-Style)</span>
            <button onClick={() => onAddClip({ id: Date.now().toString(), name: `Clip ${clips.length + 1}`, start: clips.length * 5, duration: 5, type: 'video' })} className="px-2 py-1 bg-zinc-800 hover:bg-zinc-700 rounded text-xs text-white">+ Add Clip</button>
          </div>
          <div className="h-20 bg-zinc-900 rounded border border-zinc-800 p-2 relative overflow-x-auto flex items-center space-x-2">
            {clips.map(clip => (
              <div key={clip.id} className="h-14 bg-indigo-900/60 border border-indigo-500/50 rounded px-3 flex flex-col justify-center min-w-[100px] cursor-pointer hover:border-indigo-400">
                <span className="text-xs font-bold truncate">{clip.name}</span>
                <span className="text-[10px] text-indigo-300">{clip.duration}s duration</span>
              </div>
            ))}
            {clips.length === 0 && <span className="text-xs text-zinc-500 italic">No clips on timeline. Click "+ Add Clip" to start editing.</span>}
          </div>
        </div>
      )}

      {activeTab === 'text' && (
        <div className="grid grid-cols-3 gap-2 text-xs">
          <button onClick={() => onAddClip({ id: Date.now().toString(), name: 'Title Overlay', start: 0, duration: 3, type: 'text', content: 'Cyberpunk Title' })} className="p-2 bg-zinc-800 hover:bg-zinc-700 rounded text-left">
            <div className="font-bold text-white">Cyberpunk Title</div>
            <div className="text-[10px] text-zinc-400">Animated neon title overlay</div>
          </button>
          <button onClick={() => onAddClip({ id: Date.now().toString(), name: 'Lower Third', start: 0, duration: 3, type: 'text', content: 'Subtitle / Location' })} className="p-2 bg-zinc-800 hover:bg-zinc-700 rounded text-left">
            <div className="font-bold text-white">Lower Third</div>
            <div className="text-[10px] text-zinc-400">Broadcast subtitle banner</div>
          </button>
          <button onClick={() => onAddClip({ id: Date.now().toString(), name: 'Glitch Text', start: 0, duration: 3, type: 'text', content: 'GLITCH ERROR 404' })} className="p-2 bg-zinc-800 hover:bg-zinc-700 rounded text-left">
            <div className="font-bold text-white">Glitch Text</div>
            <div className="text-[10px] text-zinc-400">RGB-split analog text</div>
          </button>
        </div>
      )}

      {activeTab === 'transitions' && (
        <div className="grid grid-cols-4 gap-2 text-xs">
          <div className="p-2 bg-zinc-800 rounded text-center cursor-pointer hover:bg-zinc-700">Dissolve / Fade</div>
          <div className="p-2 bg-zinc-800 rounded text-center cursor-pointer hover:bg-zinc-700">VHS Static Cut</div>
          <div className="p-2 bg-zinc-800 rounded text-center cursor-pointer hover:bg-zinc-700">Glitch Wipe</div>
          <div className="p-2 bg-zinc-800 rounded text-center cursor-pointer hover:bg-zinc-700">CRT Zoom</div>
        </div>
      )}

      {activeTab === 'speed' && (
        <div className="flex items-center space-x-4 text-xs">
          <span>Speed Curve:</span>
          <button className="px-2 py-1 bg-zinc-800 hover:bg-zinc-700 rounded">0.5x (Slow Mo)</button>
          <button className="px-2 py-1 bg-indigo-600 text-white rounded">1.0x (Normal)</button>
          <button className="px-2 py-1 bg-zinc-800 hover:bg-zinc-700 rounded">2.0x (Fast)</button>
          <button className="px-2 py-1 bg-zinc-800 hover:bg-zinc-700 rounded">Montage Ramp</button>
        </div>
      )}
    </div>
  )
}
