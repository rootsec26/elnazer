// Note: Gemini API calls are now handled securely via Supabase Edge Function
// No longer using direct Google Generative AI client for security reasons

// Variable to track AI status
let isAIWorking = true;
let isInitialized = false;

// Safe localStorage access for SSR compatibility
const getLocalStorageItem = (key: string): string | null => {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

const setLocalStorageItem = (key: string, value: string): void => {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore storage errors
  }
};

const removeLocalStorageItem = (key: string): void => {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(key);
  } catch {
    // Ignore storage errors
  }
};

// Lazy initialization of AI status
const initializeAIStatus = () => {
  if (isInitialized) return;
  
  // Set initial status based on saved status
  const savedStatus = getLocalStorageItem('gemini_api_status');
  if (savedStatus === 'working') {
    isAIWorking = true;
  } else if (savedStatus === 'quota_exceeded' || savedStatus === 'error') {
    isAIWorking = false;
  } else {
    isAIWorking = true;
  }
  
  isInitialized = true;
};

// Note: Gemini initialization is now handled securely in Supabase Edge Function
// No longer need client-side initialization for security reasons

export interface ChatChunk {
  id: string;
  content: string;
  timestamp?: string;
  author?: string;
}

export class AiAssistant {
  private chatChunks: ChatChunk[] = [];

  // Parse chat export text
  parseChatExport(text: string): ChatChunk[] {
    const chunks: ChatChunk[] = [];

    // Handle different data formats
    if (text.includes('**1.') && text.includes('**2.')) {
      // This appears to be a structured summary format, split by numbered sections
      const sections = text.split(/\*\*\d+\./).filter(section => section.trim());
      let chunkIndex = 0;

      for (const section of sections) {
        if (section.trim()) {
          chunks.push({
            id: `chunk_${chunkIndex++}`,
            content: section.trim(),
            timestamp: new Date().toISOString(), // Use current time for imported data
            author: 'Summary'
          });
        }
      }
    } else {
      // Standard chat export parsing
      const lines = text.split('\n');
      let currentMessage = '';
      let currentTimestamp = '';
      let currentAuthor = '';

      for (const line of lines) {
        // Chat export format: [12/17/25, 10:30:45 AM] Author: Message
        const timestampMatch = line.match(/^\[([^\]]+)\]/);

        if (timestampMatch) {
          // Save previous message if exists
          if (currentMessage.trim()) {
            chunks.push({
              id: `chunk_${chunks.length}`,
              content: currentMessage.trim(),
              timestamp: currentTimestamp,
              author: currentAuthor
            });
          }

          // Start new message
          const messagePart = line.replace(timestampMatch[0], '').trim();
          const colonIndex = messagePart.indexOf(':');

          if (colonIndex !== -1) {
            currentAuthor = messagePart.substring(0, colonIndex).trim();
            currentMessage = messagePart.substring(colonIndex + 1).trim();
          } else {
            currentAuthor = 'System';
            currentMessage = messagePart;
          }

          currentTimestamp = timestampMatch[1];
        } else if (line.trim()) {
          // Continuation of previous message
          currentMessage += '\n' + line;
        }
      }

      // Save last message
      if (currentMessage.trim()) {
        chunks.push({
          id: `chunk_${chunks.length}`,
          content: currentMessage.trim(),
          timestamp: currentTimestamp,
          author: currentAuthor
        });
      }
    }

    this.chatChunks = chunks;
    console.log(`📊 Parsed into ${chunks.length} chunks`);
    return chunks;
  }

  // Search for relevant chunks based on query
  searchRelevantChunks(query: string, maxResults: number = 5): ChatChunk[] {
    if (!query.trim()) return [];

    const queryLower = query.toLowerCase();
    const scoredChunks = this.chatChunks
      // Initial filtering: exclude deleted messages, system, dots, jokey or very short messages
      .filter(chunk => {
        const c = chunk.content.trim();

        if (!c || c === '.' || c.length < 6) return false;
        if (/this message was deleted/i.test(c)) return false;
        if (chunk.author === 'System') return false;
        if (/^(اه|ايوه|تمام|نعم|طيب|لا)$/i.test(c)) return false; // Quick meaningless replies
        if (/^<Media omitted>/i.test(c)) return false;

        return true;
      })
      .map(chunk => {
        const contentLower = chunk.content.toLowerCase();
        const authorLower = chunk.author?.toLowerCase() || '';

        // Simple scoring based on keyword matches
        let score = 0;

        // Exact phrase match gets highest score
        if (contentLower.includes(queryLower)) {
          score += 10;
        }

        // Individual word matches
        const queryWords = queryLower.split(/\s+/);
        for (const word of queryWords) {
          if (word.length > 1) { // Allow 2+ letter words for Arabic
            // Check for exact word matches and partial matches
            const wordRegex = new RegExp(`\\b${word}\\b`, 'i'); // Word boundaries
            if (wordRegex.test(contentLower)) {
              score += 4; // Higher score for word boundary matches
            } else if (contentLower.includes(word)) {
              score += 2; // Lower score for partial matches
            }
            if (authorLower.includes(word)) {
              score += 2;
            }
          }
        }

        // Additional scoring for Arabic-specific patterns
        if (queryLower.includes('متى') && contentLower.includes('موعد')) score += 3;
        if (queryLower.includes('كيف') && contentLower.includes('طريقة')) score += 3;
        if (queryLower.includes('ما') && contentLower.includes('معلومات')) score += 3;

        // Recent messages get slight boost (if timestamp available)
        if (chunk.timestamp) {
          score += 0.1;
        }

        return { chunk, score };
      });

    // Sort by score and return top results
    return scoredChunks
      .filter(item => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, maxResults)
      .map(item => item.chunk);
  }

  // Generate AI response using secure Supabase Edge Function
  async generateResponse(query: string, courseId?: string): Promise<string> {
    console.log('🤖 Starting generateResponse for query:', query, 'courseId:', courseId);
    console.log('📊 Total chat chunks available:', this.chatChunks.length);

    const relevantChunks = this.searchRelevantChunks(query, 8);
    console.log('🔍 Found relevant chunks:', relevantChunks.length);

    if (relevantChunks.length === 0) {
      const totalMessages = this.getStats().totalMessages;
      return `No relevant information found in the group conversations (${totalMessages} messages available) to answer your question. Please:\n\n1. Rephrase the question in a different way\n2. Make sure the conversations contain information about this topic\n3. Upload more comprehensive data if needed.\n\n💡 Try questions like: "When is the exam?" or "What are the course requirements?"`;
    }

    try {
      // Note: Authentication is handled by Supabase Edge Function
      const userId = null; // Will be handled by Edge Function

      // Call Supabase Edge Function instead of direct API
      const { supabase } = await import('./supabase');

      console.log('🚀 Calling Supabase Edge Function...');

      const { data, error } = await supabase.functions.invoke('gemini-chat', {
        body: {
          query,
          relevantChunks,
          userId,
          courseId
        }
      });

      if (error) {
        console.error('❌ Edge Function error:', error);
        throw error;
      }

      console.log('✅ Edge Function response received');
      return data.response;

    } catch (error: unknown) {
      console.error('❌ Error calling Edge Function:', error);

      // Fallback to showing relevant chunks
      console.log('📋 Using fallback - showing relevant chunks');

      const context = relevantChunks
        .slice(0, 3)
        .map(chunk => `${chunk.author || 'user'}: ${chunk.content}`)
        .join('\n\n');

      const errorMessage = error instanceof Error ? error.message : String(error);

      if (errorMessage.includes('429') || errorMessage.includes('quota')) {
        return `⏰ All available API keys have reached their daily limits!\n\nBased on the available conversations, here is the relevant information:\n\n${context}\n\n💡 Wait 24 hours for automatic reset or add a credit card to upgrade the plan.`;
      } else {
        return `⚠️ There is currently an issue with the AI service.\n\nBased on the available conversations, here is the relevant information:\n\n${context}\n\n💡 Try reloading the page or try again later.`;
      }
    }
  }

  // Get all chunks
  getAllChunks(): ChatChunk[] {
    return this.chatChunks;
  }

  // Clear all data
  clearData(): void {
    this.chatChunks = [];
  }

  // Get statistics
  getStats() {
    return {
      totalChunks: this.chatChunks.length,
      totalMessages: this.chatChunks.length,
      authors: [...new Set(this.chatChunks.map(c => c.author).filter(Boolean))].length
    };
  }

  // Check AI status
  getAIStatus() {
    const customApiKey = localStorage.getItem('user_gemini_api_key');
    const quotaErrorTimestamp = localStorage.getItem('gemini_quota_error');

    // Calculate hours until quota reset (24 hours from quota error)
    let hoursUntilReset = 0;
    if (quotaErrorTimestamp) {
      const errorTime = new Date(quotaErrorTimestamp).getTime();
      const now = Date.now();
      const resetTime = errorTime + (24 * 60 * 60 * 1000); // 24 hours in milliseconds
      const msUntilReset = resetTime - now;
      hoursUntilReset = Math.max(0, Math.ceil(msUntilReset / (60 * 60 * 1000)));
    }

    return {
      isAIWorking,
      hasApiKey: true, // Edge Function handles API keys securely
      hasCustomApiKey: !!customApiKey,
      customApiKeyMasked: customApiKey ? `${customApiKey.substring(0, 8)}...${customApiKey.substring(customApiKey.length - 4)}` : null,
      hasModel: true, // Edge Function handles model initialization
      lastQuotaError: getLocalStorageItem('gemini_quota_error'),
      hoursUntilReset,
      status: 'secure_edge_function', // Indicate secure implementation
    };
  }

  // Force re-enable AI (useful after quota reset)
  async forceReEnableAI(): Promise<boolean> {
    try {
      console.log('🔄 Force re-enabling AI...');

      // Initialize before checking status
    initializeAIStatus();

    // Test the Edge Function instead of direct API
      const { supabase } = await import('./supabase');

      const { error } = await supabase.functions.invoke('gemini-chat', {
        body: {
          query: 'test',
          relevantChunks: [{ content: 'test', author: 'system' }],
          userId: null
        }
      });

      if (error) {
        console.log('❌ Edge Function test failed:', error);
        setLocalStorageItem('gemini_api_status', 'error');
        return false;
      }

      isAIWorking = true;
      setLocalStorageItem('gemini_api_status', 'working');
      removeLocalStorageItem('gemini_quota_error');
      setLocalStorageItem('gemini_last_test', Date.now().toString());
      console.log('✅ AI re-enabled successfully via Edge Function');
      return true;
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.log('❌ Failed to re-enable AI:', errorMessage);

      if (errorMessage.includes('429') || errorMessage.includes('quota')) {
        setLocalStorageItem('gemini_quota_error', new Date().toISOString());
        setLocalStorageItem('gemini_api_status', 'quota_exceeded');
      } else {
        setLocalStorageItem('gemini_api_status', 'error');
      }

      return false;
    }
  }

  async loadAllData(): Promise<void> {
    // Ensure initialization
    initializeAIStatus();
    
    console.log('🔄 Loading AI Assistant data from GitHub...');

    const filesToLoad = [
      'https://raw.githubusercontent.com/kali-upper/whatsapp-group/refs/heads/main/data.txt'
    ];

    let totalLoaded = 0;

    for (const fileUrl of filesToLoad) {
      try {
        console.log(`📂 Loading: ${fileUrl}`);
        const response = await fetch(fileUrl);

        if (!response.ok) {
          console.warn(`⚠️ Failed to load ${fileUrl}: ${response.status}`);
          continue; // Skip this file and try next
        }

        const text = await response.text();
        const chunks = this.parseChatExport(text);
        totalLoaded += chunks.length;

        console.log(`✅ Loaded ${fileUrl}: ${chunks.length} messages`);
      } catch (error) {
        console.error(`❌ Error loading ${fileUrl}:`, error);
      }
    }

    // Also try to load local data.txt if available (for development)
    try {
      console.log('📂 Checking for local data.txt...');
      const localResponse = await fetch('/data.txt');
      if (localResponse.ok) {
        const localText = await localResponse.text();
        const localChunks = this.parseChatExport(localText);
        console.log(`✅ Loaded local data.txt: ${localChunks.length} messages`);
        totalLoaded += localChunks.length;
      }
    } catch {
      console.log('ℹ️ Local data.txt not available (this is normal in production)');
    }

    const stats = this.getStats();
    console.log('🎉 Data loading complete:', stats);

    if (totalLoaded < 10) {
      console.warn('⚠️ Very limited data loaded. Consider adding more chat files for better AI responses.');
    }
  }

  // Load data from a local file (for manual upload)
  async loadFromText(text: string): Promise<void> {
    console.log('🔄 Loading data from text...');
    const chunks = this.parseChatExport(text);
    console.log(`✅ Loaded from text: ${chunks.length} messages`);

    const stats = this.getStats();
    console.log('📊 Current stats:', stats);

    if (chunks.length < 10) {
      console.warn('⚠️ Limited data loaded. More data = better AI responses!');
    }
  }

  // Legacy function for backward compatibility
  async loadSampleData(): Promise<void> {
    return this.loadAllData();
  }

  // Method to reinitialize Gemini API status (for Edge Function system)
  async reinitializeGemini(): Promise<void> {
    console.log('🔄 Reinitializing Gemini API status...');

    try {
      // Clear any cached API key status
      removeLocalStorageItem('gemini_api_status');
      removeLocalStorageItem('gemini_quota_error');
      removeLocalStorageItem('gemini_last_test');

      // Reset to default state
      isAIWorking = true;
      setLocalStorageItem('gemini_api_status', 'working');
      console.log('✅ Gemini API status reinitialized successfully');
    } catch (error: unknown) {
      console.error('❌ Error reinitializing Gemini API status:', error);
      isAIWorking = false;
    }
  }
  // Generate Quiz from text
  async generateQuiz(text: string): Promise<any> {
    console.log('🧠 Generating quiz from text...');

    // Construct the prompt
    const prompt = `
      Create a quiz with exactly 5 questions based on the following text.
      Mix between "multiple-choice" and "true-false" questions.
      The content is likely in Arabic, so generate the questions and options in Arabic.
      
      Return the result as a valid JSON object with this structure:
      {
        "title": "Suggested Quiz Title",
        "questions": [
          {
            "question": "Question text",
            "options": ["Option 1", "Option 2", "Option 3", "Option 4"], // For true-false, use ["صح", "خطأ"]
            "correctAnswer": 0, // Index of correct option (0-3)
            "explanation": "Explanation of why this answer is correct",
            "type": "multiple-choice" // or "true-false"
          }
        ]
      }
      Do not include any markdown formatting (like \`\`\`json), just the raw JSON string.
      
      Text to generate quiz from:
      ${text.substring(0, 15000)}
    `;

    try {
      const { supabase } = await import('./supabase');

      // Reuse the existing gemini-chat function but with our specific prompt
      // We pass the text as a "chunk" to ensure it's in the context
      const { data, error } = await supabase.functions.invoke('gemini-chat', {
        body: {
          query: "Generate a quiz based on the context provided.",
          relevantChunks: [{ content: prompt, author: 'System' }],
          userId: null
        }
      });

      if (error) throw error;

      console.log('✅ Quiz generated successfully');
      console.log('📄 Raw response:', data.response);

      // Parse the response
      let jsonStr = data.response;

      // Clean up markdown if present
      jsonStr = jsonStr.replace(/```json/g, '').replace(/```/g, '').trim();

      // Find the first '{' and last '}' to ensure we only parse the JSON object
      const firstOpenBrace = jsonStr.indexOf('{');
      const lastCloseBrace = jsonStr.lastIndexOf('}');

      if (firstOpenBrace !== -1 && lastCloseBrace !== -1) {
        jsonStr = jsonStr.substring(firstOpenBrace, lastCloseBrace + 1);
      }

      try {
        return JSON.parse(jsonStr);
      } catch (parseError) {
        console.warn('⚠️ JSON Parse Error, attempting to repair:', parseError);

        // Attempt to repair truncated JSON
        try {
          // Find the last complete question object (ending with "},")
          const lastQuestionEnd = jsonStr.lastIndexOf('},');
          if (lastQuestionEnd !== -1) {
            // Construct a valid JSON by closing the array and object
            const repairedJsonStr = jsonStr.substring(0, lastQuestionEnd + 1) + ']}';
            console.log('🔧 Repaired JSON string:', repairedJsonStr);
            return JSON.parse(repairedJsonStr);
          }
        } catch (repairError) {
          console.error('❌ Repair failed:', repairError);
        }

        console.error('📄 Problematic JSON string:', jsonStr);
        throw new Error("Failed to parse AI response. Please try again with a shorter text.");
      }
    } catch (error) {
      console.error('❌ Error generating quiz:', error);
      throw error;
    }
  }
}

// Export singleton instance
export const aiAssistant = new AiAssistant();
