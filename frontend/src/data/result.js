/** Keep SDK response/error handling outside presentation components. */
export function unwrap({data,error}){if(error)throw error;return data;}
export async function withSignal(query,signal){return await (query?.abortSignal?query.abortSignal(signal):query);}
