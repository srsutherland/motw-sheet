import chosen from '@pb/the-chosen.json';
import crooked from '@pb/the-crooked.json';
import divine from '@pb/the-divine.json';
import expert from '@pb/the-expert.json';
import flake from '@pb/the-flake.json';
import initiate from '@pb/the-initiate.json';
import monstrous from '@pb/the-monstrous.json';
import mundane from '@pb/the-mundane.json';
import professional from '@pb/the-professional.json';
import spellslinger from '@pb/the-spellslinger.json';
import spooky from '@pb/the-spooky.json';
import wronged from '@pb/the-wronged.json';
import basicMoves from '@pb/basic_moves.json';
import homebrew from '@pb/homebrew.json';

// Alphabetical within a book
const playbooks = [
    chosen,
    crooked,
    divine,
    expert,
    flake,
    initiate,
    monstrous,
    mundane,
    professional,
    spellslinger,
    spooky,
    wronged,
];

// Every data file, by id: the namespaces an absolute reference can start with.
const files = new Map([...playbooks, basicMoves].map((file) => [file.id, file]));

export { playbooks, basicMoves, homebrew, files };
