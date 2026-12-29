# Icarus website

Edit the YAML below to publish site changes. Every file listed in pages is served to visitors, including content from private repositories.

```yaml
brand: Icarus
org: IcarusDM
heading: How can I help today?
subtitle: Chat with leading AI models, explore ideas, and build with Icarus.
placeholder: Ask anything...
menu:
  - label: Products
    group: products
  - label: Pricing
    href: /pricing
  - label: Docs
    href: /docs
  - label: GitHub
    href: https://github.com/IcarusDM
actions:
  - {label: Sign in, href: /signin}
  - {label: Get started, href: /chat}
footer:
  - {label: Documentation, href: /docs}
  - {label: Pricing, href: /pricing}
  - {label: GitHub, href: https://github.com/IcarusDM}
models: [GPT-4o, Claude Sonnet, Gemini Pro, Icarus Auto]
suggestions:
  - {label: Write code, icon: code, prompt: "Write a JavaScript function that removes duplicate values from an array."}
  - {label: Create image, icon: image, prompt: "Draft an image prompt for a floating city among the clouds."}
  - {label: Brainstorm, icon: idea, prompt: "Brainstorm three product ideas for an open source AI workspace."}
  - {label: Analyze data, icon: chart, prompt: "Show me how to analyze weekly active users and retention."}
productsTitle: Explore our products
allProducts: View all products
projectsTitle: Open source on GitHub
projectsText: Explore repositories from our organization and see what we're building.
examples:
  - {name: icarus-chat, language: TypeScript, stars: 1240, description: A conversational workspace for multiple AI models.}
  - {name: icarus-sdk, language: Python, stars: 846, description: A lightweight toolkit for connecting apps to Icarus.}
  - {name: icarus-ui, language: CSS, stars: 319, description: Interface components for conversational apps.}
pages:
  - slug: icarus-chat
    title: Icarus Chat
    type: App
    description: One chat for every AI model.
    art: orbit
    file: content/chat.md
  - slug: icarus-api
    title: Icarus API
    type: Developer tool
    description: Build AI into your apps.
    art: stack
    file: content/api.md
  - slug: icarus-studio
    title: Icarus Studio
    type: Service
    description: Custom AI for your team.
    art: bloom
    file: content/studio.md
  - {slug: docs, title: Documentation, file: content/docs.md}
  - {slug: pricing, title: Pricing, file: content/pricing.md}
  - {slug: quickstart, title: Quickstart, file: content/quickstart.md}
  - {slug: publishing, title: Publishing from GitHub, file: content/publishing.md}
```
