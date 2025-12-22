import OpenAI from 'openai';

const apiKey = process.env.OPENAI_API_KEY;
const client = apiKey ? new OpenAI({ apiKey }) : null;

export async function summarizeCompliance(result) {
  if (!client) {
    return {
      summary: 'AI disabled. Provide OPENAI_API_KEY to enable summaries.',
      recommendations: []
    };
  }
  const content = [
    `Product: ${result.productName || 'Unknown'}`,
    `Status: ${result.status}`,
    `Confidence: ${result.confidenceScore ?? 'n/a'}`,
    `Violations: ${JSON.stringify(result.violations)}`,
    `Fields: ${result.fields?.map(f => `${f.fieldName}:${f.isCompliant ? 'OK' : 'VIOLATION'}`).join(', ')}`
  ].join('\n');

  const response = await client.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      { role: 'system', content: 'You are a compliance expert. Respond with concise, actionable insights.' },
      { role: 'user', content }
    ],
    temperature: 0.2
  });
  const text = response.choices[0].message.content || '';
  return { summary: text, recommendations: [] };
}

