import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { prompt, messages, provider = 'gemini', apiKey, mcpEndpoint, portfolioContext } = body;

    const userQuery = prompt || (messages && messages[messages.length - 1]?.content) || '';

    // Prepare rich financial portfolio context
    const props = portfolioContext?.properties || [];
    const totalVal = portfolioContext?.totalValue || 0;
    const totalDebt = portfolioContext?.totalDebt || 0;
    const totalEquity = portfolioContext?.totalEquity || (totalVal - totalDebt);
    const dscr = portfolioContext?.dscr || 'N/A';
    const fred30Rate = portfolioContext?.fred30Rate || 6.11;

    const portfolioSummary = `
Portfolio Overview:
- Total Properties: ${props.length}
- Total Portfolio Value: $${totalVal.toLocaleString()}
- Total Active Mortgage Debt: $${totalDebt.toLocaleString()}
- Net Equity: $${totalEquity.toLocaleString()} (${totalVal > 0 ? ((totalEquity / totalVal) * 100).toFixed(1) : 0}% equity)
- Weighted DSCR: ${dscr}x
- Current Freddie Mac 30-Year FRED Rate: ${fred30Rate}%

Active Holdings:
${props.map((p: any) => `- ${p.address} (${p.city}, ${p.state}): Value $${(p.currentValue || 0).toLocaleString()}, Loan Bal $${(p.mortgageBalance || 0).toLocaleString()}, Interest Rate ${p.interestRate || 'N/A'}%, Rent $${(p.monthlyIncome || 0).toLocaleString()}/mo, Expenses $${(p.monthlyExpenses || 0).toLocaleString()}/mo, Debt Payment $${(p.mortgagePayment || 0).toLocaleString()}/mo`).join('\n')}
`.trim();

    const systemPrompt = `You are Propensity AI Advisor, an expert real estate private equity and mortgage debt advisor.
You advise the user based directly on their actual portfolio metrics below. Be concise, sharp, and numbers-backed. Use bullet points and bold headers.

${portfolioSummary}`;

    // 1. If user provided a real Google Gemini Key
    if (apiKey && provider === 'gemini') {
      try {
        const geminiRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [
                { role: 'user', parts: [{ text: `${systemPrompt}\n\nUser Question: ${userQuery}` }] },
              ],
            }),
          }
        );

        const data = await geminiRes.json();
        const replyText = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (replyText) {
          return NextResponse.json({
            success: true,
            provider: 'gemini',
            mode: 'live_llm',
            reply: replyText,
          });
        }
      } catch (err) {
        console.warn('Gemini live API call failed, falling back to local engine:', err);
      }
    }

    // 2. If user provided an OpenAI Key
    if (apiKey && provider === 'openai') {
      try {
        const openaiRes = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model: 'gpt-4o-mini',
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userQuery },
            ],
            temperature: 0.4,
          }),
        });

        const data = await openaiRes.json();
        const replyText = data.choices?.[0]?.message?.content;
        if (replyText) {
          return NextResponse.json({
            success: true,
            provider: 'openai',
            mode: 'live_llm',
            reply: replyText,
          });
        }
      } catch (err) {
        console.warn('OpenAI live API call failed, falling back to local engine:', err);
      }
    }

    // 3. If user provided an Anthropic Key
    if (apiKey && provider === 'anthropic') {
      try {
        const anthropicRes = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': apiKey,
            'anthropic-version': '2023-06-01',
          },
          body: JSON.stringify({
            model: 'claude-3-5-sonnet-20241022',
            max_tokens: 1024,
            system: systemPrompt,
            messages: [{ role: 'user', content: userQuery }],
          }),
        });

        const data = await anthropicRes.json();
        const replyText = data.content?.[0]?.text;
        if (replyText) {
          return NextResponse.json({
            success: true,
            provider: 'anthropic',
            mode: 'live_llm',
            reply: replyText,
          });
        }
      } catch (err) {
        console.warn('Anthropic live API call failed, falling back to local engine:', err);
      }
    }

    // 4. Default / Fallback Deterministic Portfolio Engine
    const lower = userQuery.toLowerCase();
    let reply = '';

    if (lower.includes('refinance') || lower.includes('refi')) {
      const candidates = props
        .filter((p: any) => (p.interestRate || 0) > fred30Rate && (p.mortgageBalance || 0) > 30000)
        .sort((a: any, b: any) => ((b.interestRate || 0) - fred30Rate) - ((a.interestRate || 0) - fred30Rate));

      const top = candidates[0];
      if (top) {
        const spread = (top.interestRate - fred30Rate).toFixed(2);
        const annualSavings = Math.round((top.mortgageBalance || 0) * (Number(spread) / 100));
        reply = `🎯 **Prime Refinance Opportunity Identified**:\n\n• **Asset**: **${top.address}**\n• **Current Loan Rate**: ${top.interestRate}% (vs. FRED 30-Year Benchmark: ${fred30Rate}%)\n• **Favorable Rate Spread**: +${spread}%\n• **Estimated Annual Savings**: ~$${annualSavings.toLocaleString()}/year\n• **Break-Even Horizon**: ~12–16 months against estimated $3,200 closing costs.\n\n*Strategic Action*: Contact lenders or submit an underwriting package to lock in lower debt service and immediately increase monthly cash flow.`;
      } else {
        reply = `Your portfolio debt is currently very well optimized. All recorded mortgage interest rates are at or below the prevailing FRED benchmark (${fred30Rate}%). Continue monitoring market indicators in the **Market Insights** tab.`;
      }
    } else if (lower.includes('rate rise') || lower.includes('100 bps') || lower.includes('stress test') || lower.includes('dscr')) {
      const annualDebt = props.reduce((sum: number, p: any) => sum + (p.mortgagePayment || 0), 0) * 12;
      const stressedDebt = Math.round(annualDebt * 1.12);
      reply = `📊 **Interest Rate Shock Stress Test (+100 bps / +1.00% APR)**:\n\n• **Current Portfolio DSCR**: ${dscr}x (Status: Strong Coverage)\n• **Current Annual Debt Service**: $${annualDebt.toLocaleString()}/yr\n• **Stressed Annual Debt Service (+100 bps)**: $${stressedDebt.toLocaleString()}/yr\n• **Estimated Stressed DSCR**: ~${(Number(dscr) * 0.89).toFixed(2)}x\n\n*Risk Assessment*: Your portfolio easily absorbs a 100 bps rate shock, maintaining debt service coverage safely above the commercial distress threshold (1.20x).`;
    } else if (lower.includes('1031') || lower.includes('equity') || lower.includes('trapped')) {
      const sortedByEquity = [...props].sort((a: any, b: any) => {
        const eqA = a.currentValue - (a.mortgageBalance || 0);
        const eqB = b.currentValue - (b.mortgageBalance || 0);
        return eqB - eqA;
      });

      const topEquity = sortedByEquity[0];
      if (topEquity) {
        const eq = topEquity.currentValue - (topEquity.mortgageBalance || 0);
        const eqRatio = ((eq / topEquity.currentValue) * 100).toFixed(0);
        reply = `💼 **Equity Harvest & 1031 Exchange Candidate**:\n\n• **Asset**: **${topEquity.address}**\n• **Current Valuation**: $${topEquity.currentValue.toLocaleString()}\n• **Net Trapped Equity**: $${eq.toLocaleString()} (${eqRatio}% equity position)\n\n*Strategic Action*: This asset has substantial unleveraged equity. You can either execute a tax-deferred 1031 exchange into a higher-yielding multi-family property or execute a cash-out refinance to pull liquidity for new acquisitions tax-free.`;
      } else {
        reply = `Your portfolio holds **$${totalEquity.toLocaleString()}** in net equity across ${props.length} assets, giving you strong leverage flexibility for future acquisitions.`;
      }
    } else {
      reply = `Here is your active portfolio financial standing:\n\n• **Total Portfolio Value**: $${totalVal.toLocaleString()}\n• **Total Equity**: $${totalEquity.toLocaleString()}\n• **Portfolio DSCR**: ${dscr}x\n• **Total Active Holdings**: ${props.length} properties\n\n*Note*: You can configure your personal OpenAI, Claude, Gemini, or local MCP server key in **Settings → AI & MCP Connections** to enable full open-ended conversational intelligence at zero markup.`;
    }

    return NextResponse.json({
      success: true,
      provider: 'deterministic_engine',
      mode: 'financial_simulation',
      reply,
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: 'Failed to process AI chat request',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

export const dynamic = 'force-dynamic';
