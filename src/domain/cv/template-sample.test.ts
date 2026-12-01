import { expect, it } from 'vitest'
import { createExampleCv } from './example'
import { createTemplateSample } from './template-sample'

it.each(['en', 'fr', 'ar'] as const)(
  'preserves fictional %s content while enriching only the sample',
  (language) => {
    const sample = createTemplateSample(language)
    const example = createExampleCv(language)
    expect(sample.personal.portrait).toMatch(/^data:image\/png;base64,/)
    expect(sample.skills).toEqual(
      example.skills.map((skill, index) => ({
        ...skill,
        level: [5, 4, 3, 4, 5, null][index],
      })),
    )
    expect({
      ...sample,
      personal: { ...sample.personal, portrait: '' },
      skills: example.skills,
    }).toEqual(example)
    expect(example.personal.portrait).toBe('')
    expect(example.skills.every((skill) => skill.level === null)).toBe(true)
  },
)
