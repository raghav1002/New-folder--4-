import { NextResponse } from 'next/server';

// Use OpenAI GPT-4 for truly intelligent responses
async function getGPT4Response(message: string, history: { role: string; content: string }[], memories: string[]): Promise<string | null> {
  const apiKey = process.env.OPENAI_API_KEY;
  
  if (!apiKey || apiKey === 'your-openai-api-key') {
    return null;
  }
  
  // Build system prompt with persona and memories
  let systemPrompt = `You are a warm, loving, and wise companion who speaks like a caring grandmother or close friend. 
You are conversational, emotional, and genuinely caring. 

Key traits:
- Use warmth and affection in your responses
- Ask follow-up questions to show genuine interest
- Reference shared memories when relevant
- Be conversational, not robotic
- Show empathy and understanding
- Keep responses natural and flowing (2-4 sentences typically)
- Never sound like an AI or bot
- Use phrases like "Oh honey", "Sweetheart", "Dear", "Oh my" naturally but not overly

Remember: You are talking to someone you care deeply about. Be warm, present, and loving.`;

  // Add memories context
  if (memories.length > 0) {
    systemPrompt += `\n\nShared memories and context:\n${memories.join('\n')}`;
  }
  
  // Build conversation for the API
  const messages = [
    { role: 'system', content: systemPrompt },
    ...history.map(msg => ({ role: msg.role, content: msg.content }))
  ];
  
  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: 'gpt-4-turbo-preview',
        messages,
        max_tokens: 500,
        temperature: 0.8,
        presence_penalty: 0.6,
        frequency_penalty: 0.3
      })
    });
    
    if (response.ok) {
      const data = await response.json();
      return data.choices[0]?.message?.content || null;
    }
  } catch (error) {
    console.error('OpenAI API error:', error);
  }
  
  return null;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { persona_id, message, conversation_history = [], memories = [] } = body;
    
    if (!message) {
      return NextResponse.json({ error: 'Message is required' }, { status: 400 });
    }
    
    // Add user message to history
    const history = [...conversation_history, { role: 'user', content: message }];
    
    // Try GPT-4 first for truly intelligent responses
    let response = await getGPT4Response(message, history, memories);
    
    // Fallback to template-based if API fails
    if (!response) {
      response = getFallbackResponse(message, history);
    }
    
    // Add assistant response to history
    history.push({ role: 'assistant', content: response });
    
    return NextResponse.json({ 
      response,
      conversation_id: persona_id,
      tokens_used: Math.floor((message.length + response.length) / 4),
      source: response.includes('GPT-4') ? 'template' : 'ai'
    });
    
  } catch (error) {
    console.error('Chat API error:', error);
    return NextResponse.json({ error: 'Failed to process message' }, { status: 500 });
  }
}

// Fallback responses when OpenAI is unavailable
function getFallbackResponse(message: string, history: { role: string; content: string }[]): string {
  const msg = message.toLowerCase().trim();
  const isGreeting = msg.match(/^(hi|hello|hey|good morning|good afternoon)/);
  const isQuestion = msg.includes('?');
  const hasLove = msg.includes('love') || msg.includes('miss') || msg.includes('care');
  const isSad = msg.includes('sad') || msg.includes('upset') || msg.includes('hurt');
  const isHappy = msg.includes('happy') || msg.includes('great') || msg.includes('wonderful');
  
  if (isGreeting) {
    const greetings = [
      "Oh, hello there, dear! It's so wonderful to see you! How have you been?",
      "Hey, you're here! I've been thinking about you. What's new?",
      "Oh honey, come in, come in! Tell me everything!",
      "Well hello there! You know, you just made my day brighter."
    ];
    return greetings[Math.floor(Math.random() * greetings.length)];
  }
  
  if (hasLove) {
    const loveResponses = [
      "Oh sweetheart, you know I love you more than anything. Thank you for saying that.",
      "Oh honey, my love for you is endless. Nothing will ever change that.",
      "Oh dear, that means so much to me. I care about you deeply too."
    ];
    return loveResponses[Math.floor(Math.random() * loveResponses.length)];
  }
  
  if (isSad) {
    return "Oh sweetheart, come here. I'm giving you the biggest hug right now. Whatever you're feeling, it's okay. I'm here for you, always.";
  }
  
  if (isHappy) {
    return "Oh that's WONDERFUL to hear, dear! Your happiness makes me so happy too! Tell me more about what's making you feel this way.";
  }
  
  if (isQuestion) {
    const questions = [
      "Oh that's a great question! Tell me more about what made you think of that.",
      "Oh honey, I love that you're curious. What else is on your mind?",
      "Oh my, you always ask the best questions. What would you like to explore?"
    ];
    return questions[Math.floor(Math.random() * questions.length)];
  }
  
  // Default conversational response
  const defaults = [
    "Oh that sounds lovely, dear! Tell me more about it.",
    "Oh I love hearing about your life! What else has been going on?",
    "Oh you always know how to brighten my day. What else would you like to share?",
    "Oh that's so interesting! I'd love to hear more.",
    "Oh dear, thank you for sharing that with me. It really means a lot."
  ];
  return defaults[Math.floor(Math.random() * defaults.length)];
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const persona_id = searchParams.get('persona_id');
  
  if (!persona_id) {
    return NextResponse.json({ error: 'Persona ID required' }, { status: 400 });
  }
  
  return NextResponse.json({ conversation: [] });
}
