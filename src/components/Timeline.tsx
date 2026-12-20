import React, { useState } from 'react'

export interface Keyframe {
  id: string
  time: number
  value: number
}

export interface TimelineClip {
  id: string
  name: string
  start: number
  duration: number
  type: 'video' | 'audio' | 'text'
  content?: string
  track: number // 0: Video, 1: Audio, 2: Text
  keyframes?: Keyframe[]
}

export const Timeline: React.FC<{
  clips: TimelineClip[]
  onAddClip: (clip: TimelineClip) => void
  onDeleteClip?: (id: string) => void
}> = ({ clips, onAddClip, onDeleteClip }) => {
  const [activeTab, setActiveTab] = useState<'timeline' | 'text' | 'keyframes' | 'transitions' | 'speed'>('timeline')
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null)

  const selectedClip = clips.find((c) => c.id === selectedClipId)

  return (
    <div className="bg-[#18181b] border-t border-[#27272a] text-zinc-200 p-3 select-none">
      <div className="flex items-center space-x-3 mb-2 border-b border-[#27272a] pb-2 text-xs font-medium">
        <button onClick={() => setActiveTab('timeline')} className={`px-3 py-1 rounded ${activeTab === 'timeline' ? 'bg-indigo-600 text-white' : 'hover:bg-zinc-800'}`}>Timeline Tracks</button>
        <button onClick={() => setActiveTab('text')} className={`px-3 py-1 rounded ${activeTab === 'text' ? 'bg-indigo-600 text-white' : 'hover:bg-zinc-800'}`}>Text & Titles</button>
        <button onClick={() => setActiveTab('keyframes')} className={`px-3 py-1 rounded ${activeTab === 'keyframes' ? 'bg-indigo-600 text-white' : 'hover:bg-zinc-800'}`}>Keyframe Curves</button>
        <button onClick={() => setActiveTab('transitions')} className={`px-3 py-1 rounded ${activeTab === 'transitions' ? 'bg-indigo-600 text-white' : 'hover:bg-zinc-800'}`}>Transitions</button>
        <button onClick={() => setActiveTab('speed')} className={`px-3 py-1 rounded ${activeTab === 'speed' ? 'bg-indigo-600 text-white' : 'hover:bg-zinc-800'}`}>Speed Ramping</button>
      </div>

      {activeTab === 'timeline' && (
        <div className="space-y-2">
          <div className="flex justify-between items-center text-xs text-zinc-400">
            <span>CapCut Multi-Track Studio (Video / Audio / Text Tracks)</span>
            <div className="flex space-x-2">
              <button onClick={() => onAddClip({ id: Date.now().toString(), name: `Video Clip ${clips.length + 1}`, start: 0, duration: 8, type: 'video', track: 0, keyframes: [] })} className="px-2 py-1 bg-zinc-800 hover:bg-zinc-700 rounded text-xs text-white">+ Video Track</button>
              <button onClick={() => onAddClip({ id: Date.now().toString(), name: `Audio FX ${clips.length + 1}`, start: 0, duration: 8, type: 'audio', track: 1, keyframes: [] })} className="px-2 py-1 bg-zinc-800 hover:bg-zinc-700 rounded text-xs text-white">+ Audio Track</button>
            </div>
          </div>
          <div className="space-y-1 bg-zinc-900 rounded border border-zinc-800 p-2 overflow-x-auto min-h-[110px]">
            {['V1 (Video)', 'A1 (Audio)', 'T1 (Titles)'].map((trackName, tIdx) => (
              <div key={trackName} className="flex items-center space-x-2 border-b border-zinc-800/60 pb-1 mb-1 last:border-none last:mb-0 last:pb-0">
                <span className="text-[10px] w-20 font-mono text-zinc-500 shrink-0">{trackName}</span>
                <div className="flex-1 h-10 relative bg-zinc-950/60 rounded flex items-center px-1 space-x-1">
                  {clips.filter((c) => c.track === tIdx).map((clip) => (
                    <div
                      key={clip.id}
                      onClick={() => setSelectedClipId(clip.id)}
                      className={`h-8 rounded px-2 flex flex-col justify-center min-w-[90px] cursor-pointer text-xs transition border ${selectedClipId === clip.id ? 'border-indigo-400 bg-indigo-900/80 shadow-lg' : 'border-indigo-500/40 bg-indigo-950/60 hover:border-indigo-400'}`}
                    >
                      <div className="flex justify-between items-center">
                        <span className="font-bold truncate text-[11px]">{clip.name}</span>
                        {selectedClipId === clip.id && onDeleteClip && (
                          <button onClick={(e) => { e.stopPropagation(); onDeleteClip(clip.id); }} className="text-[9px] text-red-400 hover:text-red-300 ml-1">×</button>
                        )}
                      </div>
                      <span className="text-[9px] text-indigo-300">{clip.duration}s</span>
                    </div>
                  ))}
                  {clips.filter((c) => c.track === tIdx).length === 0 && (
                    <span className="text-[10px] text-zinc-600 italic px-2">Empty track</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'text' && (
        <div className="grid grid-cols-3 gap-2 text-xs">
          <button onClick={() => onAddClip({ id: Date.now().toString(), name: 'Cyber Neon Title', start: 0, duration: 4, type: 'text', content: 'CYBERPUNK 2077', track: 2 })} className="p-2 bg-zinc-800 hover:bg-zinc-700 rounded text-left border border-zinc-700">
            <div className="font-bold text-white">Cyber Neon Title</div>
            <div className="text-[10px] text-zinc-400">Animated glowing neon title overlay</div>
          </button>
          <button onClick={() => onAddClip({ id: Date.now().toString(), name: 'VHS Timestamp', start: 0, duration: 5, type: 'text', content: 'JUL 14 1999 16:42', track: 2 })} className="p-2 bg-zinc-800 hover:bg-zinc-700 rounded text-left border border-zinc-700">
            <div className="font-bold text-white">VHS Timestamp</div>
            <div className="text-[10px] text-zinc-400">Amber/white VCR timecode overlay</div>
          </button>
          <button onClick={() => onAddClip({ id: Date.now().toString(), name: 'Glitch Warning', start: 0, duration: 3, type: 'text', content: 'SIGNAL FAILURE // ERROR', track: 2 })} className="p-2 bg-zinc-800 hover:bg-zinc-700 rounded text-left border border-zinc-700">
            <div className="font-bold text-white">Glitch Warning</div>
            <div className="text-[10px] text-zinc-400">RGB-split corrupted text overlay</div>
          </button>
        </div>
      )}

      {activeTab === 'keyframes' && (
        <div className="space-y-2 text-xs">
          <div className="flex justify-between items-center text-zinc-400">
            <span>Parameter Automation Curves (Keyframes)</span>
            <span className="text-[10px] text-indigo-400">{selectedClip ? `Selected: ${selectedClip.name}` : 'Select a clip in Timeline'}</span>
          </div>
          <div className="h-24 bg-zinc-900 rounded border border-zinc-800 p-3 relative flex flex-col justify-between">
            <div className="flex justify-between text-[10px] text-zinc-500 font-mono">
              <span>0.0s (Start)</span>
              <span>2.5s (Mid Keyframe)</span>
              <span>5.0s (End)</span>
            </div>
            <div className="absolute inset-x-4 top-1/2 h-[2px] bg-indigo-500/50 flex items-center justify-between px-2">
              <div className="w-3 h-3 rounded-full bg-indigo-400 border-2 border-white shadow cursor-pointer hover:scale-125 transition" title="Start Keyframe: 0.0" />
              <div className="w-3 h-3 rounded-full bg-amber-400 border-2 border-white shadow cursor-pointer hover:scale-125 transition" title="Mid Keyframe: Intensity 1.0" />
              <div className="w-3 h-3 rounded-full bg-indigo-400 border-2 border-white shadow cursor-pointer hover:scale-125 transition" title="End Keyframe: 0.0" />
            </div>
            <div className="text-[10px] text-zinc-400 flex justify-between items-center pt-2 border-t border-zinc-800">
              <span>Property: Glitch Intensity / Saturation Curve</span>
              <button className="px-2 py-0.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded text-[10px]">+ Add Keyframe</button>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'transitions' && (
        <div className="grid grid-cols-4 gap-2 text-xs">
          <div className="p-2 bg-zinc-800 rounded text-center cursor-pointer hover:bg-zinc-700 border border-zinc-700">Cross Dissolve</div>
          <div className="p-2 bg-zinc-800 rounded text-center cursor-pointer hover:bg-zinc-700 border border-zinc-700">VHS Static Wipe</div>
          <div className="p-2 bg-zinc-800 rounded text-center cursor-pointer hover:bg-zinc-700 border border-zinc-700">RGB Glitch Cut</div>
          <div className="p-2 bg-zinc-800 rounded text-center cursor-pointer hover:bg-zinc-700 border border-zinc-700">CRT Bloom Zoom</div>
        </div>
      )}

      {activeTab === 'speed' && (
        <div className="flex items-center space-x-4 text-xs">
          <span>Speed Ramping Curve:</span>
          <button className="px-2 py-1 bg-zinc-800 hover:bg-zinc-700 rounded">0.25x Matrix Slow-Mo</button>
          <button className="px-2 py-1 bg-indigo-600 text-white rounded">1.0x Realtime</button>
          <button className="px-2 py-1 bg-zinc-800 hover:bg-zinc-700 rounded">4.0x Fast Forward</button>
          <button className="px-2 py-1 bg-zinc-800 hover:bg-zinc-700 rounded">Variable Speed Ramp</button>
        </div>
      )}
    </div>
  )
}
