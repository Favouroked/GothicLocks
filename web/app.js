"use strict";

const search = document.querySelector("#positions");
const count = document.querySelector("#result-count");
const results = document.querySelector("#results");
const detail = document.querySelector("#detail");
const plates = document.querySelector("#plates");
const moves = document.querySelector("#moves");
const reset = document.querySelector("#reset");
const previous = document.querySelector("#previous");
const next = document.querySelector("#next");
const stepStatus = document.querySelector("#step-status");
const nextInstruction = document.querySelector("#next-instruction");

let locks = [];
let selected;
let step = 0;
let states = [];
let plateRows = [];
let moveButtons = [];

function controllerDirection(pinDirection) {
    return pinDirection === -1 ? "Right" : "Left";
}

function createPlate(index) {
    const item = document.createElement("li");
    const label = document.createElement("span");
    const track = document.createElement("span");
    const rack = document.createElement("span");
    label.className = "plate-label";
    label.textContent = `P${index + 1}`;
    label.setAttribute("aria-hidden", "true");
    track.className = "plate-track";
    track.setAttribute("role", "img");
    rack.className = "plate-rack";
    for (let notch = 0; notch < 7; notch++) {
        rack.append(document.createElement("span"));
    }
    track.append(rack);
    item.append(label, track);
    return {item, track, rack};
}

function setStep(nextStep) {
    step = nextStep;
    const current = states[step];
    const total = states.length - 1;
    const upcoming = moveButtons.find(({group}) => step >= group.start && step < group.end)?.group;
    plateRows.forEach(({item, track, rack}, index) => {
        const position = current[index];
        // The pin stays centered while the rack slides under it by one hole per turn.
        rack.style.setProperty("--rack-offset", -position);
        item.classList.toggle("aligned", position === 0);
        if (index === upcoming?.plate) {
            item.dataset.controllerDirection = controllerDirection(upcoming.dir);
        } else {
            delete item.dataset.controllerDirection;
        }
        const positionLabel = position === 0
            ? "aligned"
            : `${Math.abs(position)} ${Math.abs(position) === 1 ? "notch" : "notches"} ${position < 0 ? "left" : "right"}`;
        track.setAttribute("aria-label", `Plate ${index + 1}, ${positionLabel}`);
    });

    reset.disabled = previous.disabled = step === 0;
    next.disabled = step === total;
    nextInstruction.textContent = upcoming
        ? `Plate ${upcoming.plate + 1} · ${upcoming.end - step}x ${controllerDirection(upcoming.dir)}`
        : "Unlocked";
    stepStatus.textContent = step === 0 ? "Starting state" : `Move ${step} / ${total}`;
    moveButtons.forEach(({button, group}) => {
        if (group === upcoming) button.setAttribute("aria-current", "step");
        else button.removeAttribute("aria-current");
    });
}

function selectLock(lock) {
    selected = lock;
    for (const button of results.querySelectorAll("button")) {
        button.setAttribute("aria-pressed", String(button.dataset.id === lock?.id));
    }
    detail.hidden = !lock;
    if (!lock) return;

    document.querySelector("#lock-title").textContent = lock.name;
    document.querySelector("#lock-place").textContent = lock.place;
    const solution = lock.solution;
    const message = document.querySelector("#solution-message");
    const total = solution?.length ?? 0;
    document.querySelector("#move-count").textContent =
        solution ? `${total} ${total === 1 ? "move" : "moves"}` : "";
    message.hidden = total > 0;
    message.textContent = solution ? "This lock is already aligned." : "No legal solution found.";
    document.querySelector("#playback").hidden = total === 0;
    plateRows = lock.positions.map((_, index) => createPlate(index));
    plates.replaceChildren(...plateRows.toReversed().map(({item}) => item));
    states = [lock.positions];
    const groups = [];
    (solution ?? []).forEach(({plate, dir}, index) => {
        states.push(states.at(-1).map((position, row) =>
            position + dir * (row === plate ? 1 : lock.matrix[row][plate])
        ));
        const last = groups.at(-1);
        if (last?.plate === plate && last.dir === dir) {
            last.end = index + 1;
        } else {
            groups.push({plate, dir, start: index, end: index + 1});
        }
    });

    moveButtons = groups.map(group => {
        const {plate, dir, start, end} = group;
        const item = document.createElement("li");
        const button = document.createElement("button");
        const label = document.createElement("span");
        const direction = document.createElement("span");
        button.type = "button";
        label.textContent = `Plate ${plate + 1}`;
        direction.textContent = `${end - start}x ${controllerDirection(dir)}`;
        button.append(label, direction);
        button.addEventListener("click", () => setStep(end));
        item.append(button);
        return {item, button, group};
    });
    moves.replaceChildren(...moveButtons.map(({item}) => item));
    setStep(0);
}

function findLocks() {
    const query = search.value.trim().replaceAll("−", "-");
    const valid = !query || /^[+-]?[0-3](?:(?:\s*,\s*|\s+)[+-]?[0-3])*$/.test(query);
    search.setAttribute("aria-invalid", String(!valid));
    const positions = query ? query.split(/[\s,]+/).map(Number) : [];
    const matching = valid ? locks.filter(lock =>
        !positions.length || (
            lock.positions.length === positions.length &&
            lock.positions.every((position, index) => position === positions[index])
        )
    ) : [];
    count.textContent = valid
        ? `${matching.length} ${matching.length === 1 ? "lock" : "locks"} found`
        : "Use whole numbers from −3 to +3.";
    results.replaceChildren(...matching.map(lock => {
        const item = document.createElement("li");
        const button = document.createElement("button");
        const name = document.createElement("strong");
        const place = document.createElement("span");
        const positions = document.createElement("span");
        button.type = "button";
        button.dataset.id = lock.id;
        name.textContent = lock.name;
        place.textContent = lock.place;
        positions.className = "result-positions";
        positions.textContent = lock.positions.join(" · ");
        button.append(name, place, positions);
        button.addEventListener("click", () => selectLock(lock));
        item.append(button);
        return item;
    }));
    selectLock(matching.includes(selected) ? selected : matching[0]);
}

document.querySelector("#search-form").addEventListener("submit", event => event.preventDefault());
reset.addEventListener("click", () => setStep(0));
previous.addEventListener("click", () => setStep(step - 1));
next.addEventListener("click", () => setStep(step + 1));

fetch("solutions.json")
    .then(response => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
    })
    .then(data => {
        locks = data.entries;
        search.addEventListener("input", findLocks);
        findLocks();
    })
    .catch(() => {
        count.textContent = "Could not load the solution catalog.";
    });
