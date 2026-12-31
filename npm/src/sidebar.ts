import { writeFileSync } from 'node:fs';
import { Application } from './application.ts';

/** Generates the wiki _Sidebar.md as a nested list of owners/categories and their wiki pages. */
export class Sidebar extends Application<void> {
  override run(): void {
    const sections = [...this.ownedWikiMaps, ...this.plainWikiMaps].map(([namespace, wikis]) => {
      const links = wikis.map((wiki) => `  - [[${wiki.replaceAll('.md', '')}]]\n`);
      return `- ${this.labelFor(namespace)}\n${links.join('')}`;
    });
    writeFileSync(this.pathToSidebar, sections.join(''));
  }
}
