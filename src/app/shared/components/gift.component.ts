import { Component, Input } from '@angular/core';
@Component({
  selector: 'app-gift',
  standalone: true,
  template: ` <div class="gift-scene" [class.gift-open]="open">
    <svg
      viewBox="0 0 400 350"
      role="img"
      [attr.aria-label]="
        open
          ? 'Presente vermelho aberto com laço dourado e brilhos'
          : 'Presente vermelho fechado com laço dourado'
      "
    >
      <defs>
        <linearGradient id="box-red" x1="0" y1="0" x2="1" y2="1">
          <stop stop-color="#d75660" />
          <stop offset="1" stop-color="#912d40" />
        </linearGradient>
        <linearGradient id="ribbon-gold">
          <stop stop-color="#c5984d" />
          <stop offset=".5" stop-color="#f5d994" />
          <stop offset="1" stop-color="#d5ad60" />
        </linearGradient>
        <radialGradient id="gift-glow">
          <stop stop-color="#e8c478" stop-opacity=".28" />
          <stop offset="1" stop-color="#e8c478" stop-opacity="0" />
        </radialGradient>
      </defs>
      <circle cx="200" cy="190" r="160" fill="url(#gift-glow)" />
      <ellipse cx="200" cy="315" rx="117" ry="15" fill="#061c15" opacity=".6" />
      <g class="gift-sparks" fill="#e8c478">
        @for (s of sparks; track $index) {
          <path
            [attr.transform]="'translate(' + s[0] + ' ' + s[1] + ')'"
            d="M0-7 2-2 7 0 2 2 0 7-2 2-7 0-2-2Z"
          />
        }
      </g>
      <rect x="95" y="179" width="210" height="132" rx="9" fill="url(#box-red)" />
      <path d="M95 180h210v14H95z" fill="#711f34" opacity=".24" />
      <rect x="182" y="178" width="38" height="133" fill="url(#ribbon-gold)" />
      <g class="gift-lid">
        <rect x="81" y="145" width="238" height="43" rx="7" fill="#d54c5b" />
        <rect x="182" y="145" width="38" height="43" fill="#f1d38c" />
        <path
          d="M200 145c-76-4-102-44-77-58 26-15 62 26 77 58Zm0 0c76-4 102-44 77-58-26-15-62 26-77 58Z"
          fill="none"
          stroke="url(#ribbon-gold)"
          stroke-width="13"
        />
        <circle cx="200" cy="143" r="14" fill="#f3d992" />
      </g>
      <g class="gift-magic" stroke="#efd48a" stroke-width="3" stroke-linecap="round">
        <path d="m142 154-17-37M201 146v-47M259 154l25-31" stroke-dasharray="5 9" />
      </g>
    </svg>
  </div>`,
  styles: [
    `
      :host {
        display: block;
      }
      .gift-scene {
        width: min(100%, 350px);
        margin: auto;
      }
      .gift-scene svg {
        width: 100%;
        overflow: visible;
      }
      .gift-lid {
        transform-origin: 200px 160px;
        transition: transform 0.85s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .gift-open .gift-lid {
        transform: translate(4px, -75px) rotate(12deg);
      }
      .gift-sparks {
        opacity: 0.65;
        transform-origin: center;
        transition:
          transform 0.8s,
          opacity 0.8s;
      }
      .gift-open .gift-sparks {
        transform: scale(1.1);
        opacity: 1;
      }
      .gift-magic {
        opacity: 0;
        transition: opacity 0.5s 0.2s;
      }
      .gift-open .gift-magic {
        opacity: 1;
      }
      @media (prefers-reduced-motion: reduce) {
        .gift-lid,
        .gift-sparks,
        .gift-magic {
          transition: none;
        }
      }
    `,
  ],
})
export class GiftComponent {
  @Input() open = false;
  readonly sparks = [
    [60, 130],
    [330, 116],
    [337, 250],
    [66, 260],
    [122, 66],
    [289, 59],
    [102, 318],
    [306, 310],
  ];
}
