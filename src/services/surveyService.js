/**
 * Note: Questionnaire mock service deprecated.
 * App data is handled via src/services/dataService.js communicating with the Express backend REST API.
 */
export async function fetchSurveys() { return { data: [], error: null }; }
export async function fetchSurveyById() { return { data: null, error: null }; }
export async function createSurvey() { return { data: null, error: null }; }
export async function updateSurvey() { return { data: null, error: null }; }
export async function deleteSurvey() { return { error: null }; }
export async function submitSurveyResponse() { return { data: null, error: null }; }
export async function fetchSurveyResponses() { return { data: [], error: null }; }
export async function fetchUserResponses() { return { data: [], error: null }; }
export async function fetchAdminMetrics() { return { data: {}, error: null }; }
