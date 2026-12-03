async function getInstitutions() {
  const institutionen = await fetch("api/institutions");
  return await institutionen.json();
}

async function putInstitution(updatedInstitution) {
  await fetch("api/institutions/" + updatedInstitution.id, { method: "PUT", headers: { "Contenet-Type": "application/json" }, body: updatedInstitution })
}