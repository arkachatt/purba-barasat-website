/**
 * <academic-streams>
 *
 * The Higher Secondary streams — Science, Arts and Commerce — as three tabs of
 * one page. The tab lives in the URL hash (academics.html#commerce) so the
 * header dropdown can link straight to a stream and Back steps between them.
 * The tab rail itself is calendar.css's, shared with Administration.
 *
 * Every stream is rendered and the others hidden, so the baked copy that
 * tools/prerender.py writes carries every stream's words, not only the one
 * that happened to be open.
 */
import { SiteComponent, define } from '../core/component.js';
import { html, raw, each, when, qsa } from '../core/dom.js';
import { academics } from '../data/site.js';

const streams = academics.streams;
const hasContent = (stream) => stream.sections.length > 0;
const streamFromHash = () => {
  const id = window.location.hash.replace('#', '');
  return streams.some((stream) => stream.id === id) ? id : null;
};

class AcademicStreams extends SiteComponent {
  /* With no hash, open on a stream that has something to say rather than an
     empty state. */
  get current() {
    return streamFromHash() || (streams.find(hasContent) || streams[0]).id;
  }

  connectedCallback() {
    super.connectedCallback();
    this._onHash = () => this.showTab(this.current);
    window.addEventListener('hashchange', this._onHash);
  }

  disconnectedCallback() { window.removeEventListener('hashchange', this._onHash); }

  render() {
    const current = this.current;
    const block = (b) => b.type === 'ul'
      ? html`<ul>${each(b.items, (item) => html`<li>${item}</li>`)}</ul>`
      : html`<p>${b.text}</p>`;

    return html`
      <div class="tabs" role="tablist">
        ${each(streams, (stream) => html`
          <a class="tab" role="tab" href="#${stream.id}" data-tab="${stream.id}"
             aria-selected="${stream.id === current}">${stream.label}
            <span class="bn">${stream.bn}</span></a>`)}
      </div>
      <div class="seg tabs-seg" role="tablist">
        ${each(streams, (stream) => html`
          <a class="seg-opt" role="tab" href="#${stream.id}" data-tab="${stream.id}"
             aria-selected="${stream.id === current}">${stream.short}</a>`)}
      </div>

      ${each(streams, (stream) => html`
        <div class="stream-panel" data-panel="${stream.id}" ${raw(stream.id === current ? '' : 'hidden')}>
          ${hasContent(stream)
            ? html`
              <article class="prose">
                ${each(stream.sections, (section) => html`
                  <section>
                    <h2>${section.heading}</h2>
                    ${each(section.blocks, block)}
                  </section>`)}
              </article>
              ${when(stream.photos.length, () => html`
                <section class="stream-photos">
                  <div class="section-head section-head--roomy">
                    <h2>Around the department <span class="bn">/ বিভাগের ছবি</span></h2>
                  </div>
                  <div class="stream-photo-grid">
                    ${each(stream.photos, (photo) => html`
                      <figure class="blueprint stream-photo">
                        <img src="${photo.src}" alt="${photo.alt}"
                             width="${photo.width}" height="${photo.height}" loading="lazy">
                        <figcaption>${photo.caption}</figcaption>
                      </figure>`)}
                  </div>
                </section>`)}`
            : html`
              <empty-state icon="${stream.icon}" heading="${academics.emptyHeading}"
                           action="Contact the office" action-href="contact.html">
                ${academics.emptyBody}
                <span class="bn">এই বিভাগের পাতা এখনও প্রকাশিত হয়নি।</span>
              </empty-state>`}
        </div>`)}`;
  }

  hydrate() {
    qsa('[data-tab]', this).forEach((link) => link.addEventListener('click', () => {
      /* The hash change does the work; this only keeps the click snappy. */
      this.showTab(link.dataset.tab);
    }));
  }

  showTab(id) {
    qsa('[data-tab]', this).forEach((link) =>
      link.setAttribute('aria-selected', String(link.dataset.tab === id)));
    qsa('[data-panel]', this).forEach((panel) => { panel.hidden = panel.dataset.panel !== id; });
  }
}

define('academic-streams', AcademicStreams);
