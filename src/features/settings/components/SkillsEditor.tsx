import { useState } from 'react'
import { Plus, Sparkles, X } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface SkillsEditorProps {
  skills: string[]
  interests: string[]
  categories: string[]
  onChange: (next: {
    skills: string[]
    interests: string[]
    categories: string[]
  }) => void
}

export function SkillsEditor({
  skills,
  interests,
  categories,
  onChange,
}: SkillsEditorProps) {
  const [editing, setEditing] = useState(false)
  const [skillInput, setSkillInput] = useState('')
  const [interestInput, setInterestInput] = useState('')
  const [categoryInput, setCategoryInput] = useState('')

  const addItem = (
    list: string[],
    value: string,
    key: 'skills' | 'interests' | 'categories',
    clear: () => void
  ) => {
    const trimmed = value.trim()
    if (!trimmed || list.includes(trimmed)) return
    onChange({
      skills,
      interests,
      categories,
      [key]: [...list, trimmed],
    })
    clear()
  }

  const removeItem = (
    list: string[],
    target: string,
    key: 'skills' | 'interests' | 'categories'
  ) => {
    onChange({
      skills,
      interests,
      categories,
      [key]: list.filter((item) => item !== target),
    })
  }

  return (
    <div className="rounded-2xl border border-line bg-white p-5 shadow-xs">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-forge" />
          <h3 className="font-display text-base font-bold text-ink">
            Skills & Interests
          </h3>
        </div>
        <button
          type="button"
          onClick={() => setEditing((v) => !v)}
          className="text-xs font-semibold text-forge hover:underline"
        >
          {editing ? 'Done' : 'Edit'}
        </button>
      </div>

      {/* Skills */}
      <div className="mt-4">
        <p className="text-xs font-semibold text-slate-600">Skills</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {skills.map((skill) => (
            <span
              key={skill}
              className="inline-flex items-center gap-1 rounded-lg border border-line bg-bg px-2.5 py-1 text-xs font-medium text-ink"
            >
              {skill}
              {editing && (
                <button
                  type="button"
                  onClick={() => removeItem(skills, skill, 'skills')}
                  className="text-slate-400 hover:text-red-600"
                  aria-label={`Remove ${skill}`}
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </span>
          ))}
        </div>
        {editing && (
          <div className="mt-2 flex gap-1.5">
            <input
              type="text"
              value={skillInput}
              onChange={(e) => setSkillInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  addItem(skills, skillInput, 'skills', () => setSkillInput(''))
                }
              }}
              placeholder="Add skill..."
              className="h-8 flex-1 rounded-lg border border-line px-2.5 text-xs outline-none focus:border-forge"
            />
            <Button
              type="button"
              size="sm"
              onClick={() => addItem(skills, skillInput, 'skills', () => setSkillInput(''))}
              className="h-8 rounded-lg bg-forge px-2.5 text-xs text-on-primary hover:bg-forge-deep"
            >
              <Plus className="h-3.5 w-3.5" />
            </Button>
          </div>
        )}
      </div>

      {/* Interests */}
      <div className="mt-4">
        <p className="text-xs font-semibold text-slate-600">Interests</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {interests.map((interest) => (
            <span
              key={interest}
              className="inline-flex items-center gap-1 rounded-lg bg-mint/70 px-2.5 py-1 text-xs font-medium text-forge-deep"
            >
              {interest}
              {editing && (
                <button
                  type="button"
                  onClick={() => removeItem(interests, interest, 'interests')}
                  className="text-forge hover:text-red-600"
                  aria-label={`Remove ${interest}`}
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </span>
          ))}
        </div>
        {editing && (
          <div className="mt-2 flex gap-1.5">
            <input
              type="text"
              value={interestInput}
              onChange={(e) => setInterestInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  addItem(interests, interestInput, 'interests', () =>
                    setInterestInput('')
                  )
                }
              }}
              placeholder="Add interest..."
              className="h-8 flex-1 rounded-lg border border-line px-2.5 text-xs outline-none focus:border-forge"
            />
            <Button
              type="button"
              size="sm"
              onClick={() =>
                addItem(interests, interestInput, 'interests', () => setInterestInput(''))
              }
              className="h-8 rounded-lg bg-forge px-2.5 text-xs text-on-primary hover:bg-forge-deep"
            >
              <Plus className="h-3.5 w-3.5" />
            </Button>
          </div>
        )}
      </div>

      {/* Professional Categories */}
      <div className="mt-4">
        <p className="text-xs font-semibold text-slate-600">Professional Categories</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {categories.map((cat) => (
            <span
              key={cat}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-medium text-forge-bright"
            >
              {cat}
              {editing && (
                <button
                  type="button"
                  onClick={() => removeItem(categories, cat, 'categories')}
                  className="text-forge-bright hover:text-red-600"
                  aria-label={`Remove ${cat}`}
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </span>
          ))}
        </div>
        {editing && (
          <div className="mt-2 flex gap-1.5">
            <input
              type="text"
              value={categoryInput}
              onChange={(e) => setCategoryInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  addItem(categories, categoryInput, 'categories', () =>
                    setCategoryInput('')
                  )
                }
              }}
              placeholder="Add category..."
              className="h-8 flex-1 rounded-lg border border-line px-2.5 text-xs outline-none focus:border-forge"
            />
            <Button
              type="button"
              size="sm"
              onClick={() =>
                addItem(categories, categoryInput, 'categories', () =>
                  setCategoryInput('')
                )
              }
              className="h-8 rounded-lg bg-forge px-2.5 text-xs text-on-primary hover:bg-forge-deep"
            >
              <Plus className="h-3.5 w-3.5" />
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
