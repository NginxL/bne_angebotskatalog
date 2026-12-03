const titleElement = document.getElementById("title");
const imageElement = document.getElementById("image");

const institutionOptions = document.getElementById("institution-options");
const range = document.createRange();
range.selectNode(institutionOptions);

let institutionen = undefined;

async function selectInstitution(id) {
    if (!institutionen) {
        return;
    }
    console.log(institutionen);
    titleElement.innerText = institutionen[id].name;
    imageElement.setAttribute('src', institutionen[id].logo_url)
}

async function changeImage(url, institutionId) {
    if (!institutionen) {
        return;
    }
    const updated = await putInstitution({ ...institutionen[institutionId], logo_url: url });
    console.log(updated)
}

async function loadInstitutions() {
    institutionen = await getInstitutions();
    for (let counter = 0; counter < institutionen.length; counter++) {
        const institution = institutionen[counter];
        const newElement = document.createElement("option");
        newElement.setAttribute("value", counter);
        newElement.innerText = institution.name;
        range.insertNode(newElement);
    }
    selectInstitution(2);
}

const institutionSelect = document.getElementById("institution-select");
institutionSelect.addEventListener("change", async (event) => {
    await selectInstitution(event.target.value);
})

loadInstitutions();


