import React, { useState } from 'react';

const ChatWidget = () => {
    const [isOpen, setIsOpen] = useState(false);
    const [messages, setMessages] = useState([
        { from: 'bot', text: "Hi! I'm your virtual assistant. How can I help you today?" }
    ]);
    const [inputValue, setInputValue] = useState('');

    const toggleChat = () => setIsOpen(!isOpen);

    const handleSend = () => {
        if (inputValue.trim() === '') return;

        const newMessages = [...messages, { from: 'user', text: inputValue }];
        setMessages(newMessages);
        setInputValue('');

        // Simulate bot response
        setTimeout(() => {
            setMessages(prev => [...prev, { from: 'bot', text: "Thanks for your message! An agent will be with you shortly." }]);
        }, 1000);
    };
    
    return (
        <div className="chat-widget">
            <div className="chat-button" onClick={toggleChat}>💬</div>
            {isOpen && (
                <div className="chat-box">
                    <div className="chat-header">
                        ADAB Assistant
                        <span className="close-btn" onClick={toggleChat}>&times;</span>
                    </div>
                    <div className="chat-messages">
                        {messages.map((msg, index) => (
                            <div key={index} className={msg.from === 'bot' ? 'bot-msg' : 'user-msg'}>
                                {msg.text}
                            </div>
                        ))}
                    </div>
                    <div className="chat-input">
                        <input
                            type="text"
                            placeholder="Type a message..."
                            value={inputValue}
                            onChange={(e) => setInputValue(e.target.value)}
                            onKeyPress={(e) => e.key === 'Enter' && handleSend()}
                        />
                        <button onClick={handleSend}>Send</button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ChatWidget;