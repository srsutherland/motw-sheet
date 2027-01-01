<template>
<section id="ratings" class="view-ratings">
    <table>
        <tr v-for="rating in RATINGS" :key="rating">
            <td>
                <div
                    class="stat-bubble"
                    :data-rating-name="rating"
                    :data-rating="state.ratings[rating]"
                >
                    {{ state.ratings[rating] }}
                </div>
            </td>
            <td class="name stat-name">{{ rating }}</td>
            <td class="basic-moves">
                <ul>
                    <li v-for="move in basicMovesByRating(rating)" :key="move.name">
                        <HoverPopup plain>
                            <template #trigger>{{ move.name }}</template>
                            <BasicMoveText :move="move" />
                        </HoverPopup>
                        <em v-if="isAdvanced(move)"> (advanced)</em>
                    </li>
                </ul>
            </td>
        </tr>
    </table>
</section>
</template>

<script setup>
import { useHunterState } from '@/HunterContext';
import { RATINGS, basicMovesByRating } from '@/HunterState';
import { pathOf } from '@/PlaybookData';
import BasicMoveText from '../shared/BasicMoveText.vue';
import HoverPopup from '../shared/HoverPopup.vue';

const state = useHunterState();

const isAdvanced = (move) => state.value.advanced.has(pathOf(move));
</script>

<style scoped>
.stat-bubble {
    display: inline-block;
    width: 2em;
    height: 2em;
    border-radius: 50%;
    border: 3px solid grey;
    text-align: center;
    line-height: 2em;
    margin: 3px;
}

.stat-name {
    text-transform: capitalize;
    padding-left: .7em;
    font-size: 1.7em;
    font-family: 'ThirdMan', 'sans-serif';
    letter-spacing: 0.1em;
    font-weight: normal;
}

td ul {
    margin: 0;
}

/* Out of range: above 3 as 4 (first rule), below -1 as -2 (second) */
.stat-bubble[data-rating] {
    background-color: var(--color-rating-background-4);
}

.stat-bubble[data-rating^="-"] {
    background-color: var(--color-rating-background--2);
}

.stat-bubble[data-rating="-1"] {
    background-color: var(--color-rating-background--1);
}

.stat-bubble[data-rating="0"] {
    background-color: var(--color-rating-background-0);
}

.stat-bubble[data-rating="1"] {
    background-color: var(--color-rating-background-1);
}

.stat-bubble[data-rating="2"] {
    background-color: var(--color-rating-background-2);
}

.stat-bubble[data-rating="3"] {
    background-color: var(--color-rating-background-3);
}
</style>
