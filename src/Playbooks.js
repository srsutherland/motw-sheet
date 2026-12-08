import divine from '@pb/the-divine.json';
import expert from '@pb/the-expert.json';
import monstrous from '@pb/the-monstrous.json';
import professional from '@pb/the-professional.json';
import spellslinger from '@pb/the-spellslinger.json';
import basicMoves from '@pb/basic_moves.json';
import homebrew from '@pb/homebrew.json';

// Alphabetical within a book
const playbooks = [
    divine,
    expert,
    monstrous,
    professional,
    spellslinger,
];

// Every data file, by id: the namespaces an absolute reference can start with.
const files = new Map([...playbooks, basicMoves, homebrew].map((file) => [file.id, file]));

export { playbooks, basicMoves, homebrew, files };
