import actionScientist from '@pb/the-action-scientist.json';
import chosen from '@pb/the-chosen.json';
import crooked from '@pb/the-crooked.json';
import divine from '@pb/the-divine.json';
import expert from '@pb/the-expert.json';
import flake from '@pb/the-flake.json';
import gumshoe from '@pb/the-gumshoe.json';
import initiate from '@pb/the-initiate.json';
import monstrous from '@pb/the-monstrous.json';
import mundane from '@pb/the-mundane.json';
import professional from '@pb/the-professional.json';
import snoop from '@pb/the-snoop.json';
import spellslinger from '@pb/the-spellslinger.json';
import spooky from '@pb/the-spooky.json';
import wronged from '@pb/the-wronged.json';
import basicMoves from '@pb/basic_moves.json';
import homebrew from '@pb/homebrew.json';

// By book, alphabetical within each
const playbooks = [
    // Revised Edition (2015)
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
    // Tome of Mysteries (2020)
    gumshoe,
    // Hardcover Edition (2023)
    snoop,
    // Slayer's Survival Kit (2025)
    actionScientist,
];

// Every data file, by id: the namespaces an absolute reference can start with.
const files = new Map([...playbooks, basicMoves].map((file) => [file.id, file]));

export { playbooks, basicMoves, homebrew, files };
