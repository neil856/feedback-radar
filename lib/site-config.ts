export type SocialLink = { label: string; href: string }

export const siteConfig = {
  name: 'Palash Verma',
  portfolio: 'https://palashverma.tech',
  description: "Upload real reviews or support tickets, inspect themes and low-rating patterns, review Gemini suggestions and export labelled feedback.",
  socials: [
    { label: 'Portfolio', href: 'https://palashverma.tech' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/palash-verma' },
    { label: 'GitHub', href: 'https://github.com/neil856' },
  ] as SocialLink[],
}
